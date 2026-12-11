<?php

namespace Tests\Feature;

use App\Models\CoinTransaction;
use App\Models\Project;
use App\Models\SpinLog;
use App\Models\User;
use App\Services\GameService;
use App\Services\SlotEngine;
use Database\Seeders\ProjectSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class GameApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProjectSeeder::class);
    }

    private function player(array $attributes = []): User
    {
        $user = User::factory()->create($attributes);
        Sanctum::actingAs($user);

        return $user;
    }

    private function fixedEngine(): void
    {
        $engine = $this->mock(SlotEngine::class);
        $result = (new SlotEngine)->spin(10, 25, fn (): float => 0.0);
        $engine->shouldReceive('spin')->once()->with(10, 25)->andReturn($result);
    }

    public function test_private_endpoints_require_authentication(): void
    {
        $this->getJson('/api/v1/me')->assertUnauthorized();
        $this->postJson('/api/v1/spins', [])->assertUnauthorized();
        $this->getJson('/api/v1/health')->assertOk();
    }

    public function test_guest_bootstrap_retries_recover_one_player_and_do_not_refill(): void
    {
        $key = (string) Str::uuid();
        $first = $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertOk();
        $token = $first->json('token');
        $this->withToken($token)->getJson('/api/v1/me')->assertOk()->assertJsonPath('state.coins', 1000)->assertJsonCount(6, 'projects');
        User::query()->update(['coins' => 7]);
        $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertOk();
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseCount('coin_transactions', 1);
        $this->assertSame(7, User::first()->coins);
    }

    public function test_guest_can_register_without_losing_balance_and_login_from_another_device(): void
    {
        $user = $this->player(['coins' => 123, 'email' => null, 'password' => null, 'is_guest' => true]);
        $this->postJson('/api/v1/auth/register', ['name' => 'Sora', 'email' => 'SORA@example.com', 'password' => 'test-password-123', 'password_confirmation' => 'test-password-123'])
            ->assertOk();
        $user->refresh();
        $this->assertFalse($user->is_guest);
        $this->assertSame(123, $user->coins);
        $this->assertTrue(Hash::check('test-password-123', $user->password));
        $this->postJson('/api/v1/auth/login', ['email' => 'sora@example.com', 'password' => 'test-password-123'])->assertOk()->assertJsonStructure(['token']);
        $this->postJson('/api/v1/auth/login', ['email' => 'sora@example.com', 'password' => 'wrong'])->assertUnprocessable();
        $this->assertDatabaseCount('users', 1);
    }

    public function test_spin_commits_accounting_and_retry_returns_the_identical_result_once(): void
    {
        $user = $this->player();
        $this->fixedEngine();
        $payload = ['requestId' => (string) Str::uuid(), 'projectId' => '1', 'bet' => 10, 'payout' => 999999, 'userId' => 999, 'selfReturnRate' => 1];
        $first = $this->postJson('/api/v1/spins', $payload)->assertOk()
            ->assertJsonPath('snapshot.state.coins', 997)->assertJsonPath('snapshot.state.totalDonated', 23)
            ->assertJsonPath('snapshot.state.totalSpins', 1)->assertJsonPath('snapshot.state.totalWins', 1)
            ->assertJsonPath('snapshot.state.donationsByProject.1', 23);
        $retry = $this->postJson('/api/v1/spins', $payload)->assertOk();
        $this->assertEquals($first->json('result'), $retry->json('result'));
        $this->assertDatabaseCount('spin_logs', 1);
        $this->assertDatabaseCount('coin_transactions', 1);
        $this->assertSame(997, $user->fresh()->coins);
        $this->assertDatabaseHas('spin_logs', ['rules_version' => 1, 'return_percent' => 25, 'raw_payout' => 30]);
    }

    public function test_reusing_request_id_with_changed_payload_or_other_action_is_rejected(): void
    {
        $this->player();
        $this->fixedEngine();
        $payload = ['requestId' => (string) Str::uuid(), 'projectId' => '1', 'bet' => 10];
        $this->postJson('/api/v1/spins', $payload)->assertOk();
        $this->postJson('/api/v1/spins', [...$payload, 'bet' => 25])->assertConflict();
        $this->postJson('/api/v1/me/refills', ['requestId' => $payload['requestId']])->assertConflict();
        $this->assertDatabaseCount('spin_logs', 1);
    }

    public function test_retry_still_returns_original_result_after_project_is_disabled(): void
    {
        $this->player();
        $this->fixedEngine();
        $payload = ['requestId' => (string) Str::uuid(), 'projectId' => '1', 'bet' => 10];
        $first = $this->postJson('/api/v1/spins', $payload)->assertOk();
        Project::find(1)->update(['is_active' => false, 'return_percent' => 85]);
        $retry = $this->postJson('/api/v1/spins', $payload)->assertOk();
        $this->assertEquals($first->json('result'), $retry->json('result'));
    }

    public function test_invalid_inputs_or_insufficient_coins_never_change_balance(): void
    {
        $user = $this->player(['coins' => 9]);
        $payload = ['requestId' => (string) Str::uuid(), 'projectId' => '1', 'bet' => 10];
        $this->postJson('/api/v1/spins', $payload)->assertUnprocessable()->assertJsonPath('code', 'INSUFFICIENT_COINS');
        $this->postJson('/api/v1/spins', [...$payload, 'bet' => -10])->assertUnprocessable();
        $this->postJson('/api/v1/spins', [...$payload, 'bet' => 25.5])->assertUnprocessable();
        $this->postJson('/api/v1/spins', [...$payload, 'projectId' => 999])->assertUnprocessable();
        $this->assertSame(9, $user->fresh()->coins);
        $this->assertDatabaseCount('spin_logs', 0);
        $this->assertDatabaseCount('coin_transactions', 0);
    }

    public function test_failure_while_recording_the_ledger_rolls_back_every_change(): void
    {
        $user = $this->player();
        $this->fixedEngine();
        CoinTransaction::creating(function (): void {
            throw new RuntimeException('simulated write failure');
        });
        try {
            app(GameService::class)->spin($user, (string) Str::uuid(), 10, 1);
            $this->fail('Expected transaction to fail');
        } catch (RuntimeException $exception) {
            $this->assertSame('simulated write failure', $exception->getMessage());
        } finally {
            CoinTransaction::flushEventListeners();
        }
        $this->assertSame(1000, $user->fresh()->coins);
        $this->assertSame(0, $user->fresh()->total_donated);
        $this->assertDatabaseCount('spin_logs', 0);
        $this->assertDatabaseCount('coin_transactions', 0);
    }

    public function test_refill_requires_balance_below_ten_and_is_idempotent(): void
    {
        $user = $this->player();
        $payload = ['requestId' => (string) Str::uuid()];
        $this->postJson('/api/v1/me/refills', $payload)->assertUnprocessable();
        $user->forceFill(['coins' => 9])->save();
        $this->postJson('/api/v1/me/refills', $payload)->assertOk()->assertJsonPath('snapshot.state.coins', 1009);
        $this->postJson('/api/v1/me/refills', $payload)->assertOk()->assertJsonPath('snapshot.state.coins', 1009);
        $this->assertDatabaseCount('coin_transactions', 1);
    }

    public function test_personal_history_does_not_expose_another_players_records(): void
    {
        $owner = User::factory()->create();
        SpinLog::factory()->create(['user_id' => $owner->id, 'project_id' => 1]);
        $this->player();
        $this->getJson('/api/v1/me/spins?userId='.$owner->id)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/me')->assertOk()->assertJsonCount(0, 'state.slotLogs');
        $this->getJson('/api/v1/me/spins?perPage=101')->assertUnprocessable();
    }

    public function test_history_is_paginated_and_summary_remains_complete_after_a_hundred_spins(): void
    {
        $user = $this->player(['total_spins' => 105, 'total_wins' => 105, 'total_donated' => 2415]);
        for ($sequence = 1; $sequence <= 105; $sequence++) {
            SpinLog::factory()->create(['user_id' => $user->id, 'project_id' => 1, 'sequence' => $sequence]);
        }
        $this->getJson('/api/v1/me')->assertOk()->assertJsonPath('state.totalSpins', 105)->assertJsonCount(100, 'state.slotLogs')
            ->assertJsonPath('history.13.amount', 2415);
        $this->getJson('/api/v1/me/spins?perPage=30&page=2')->assertOk()->assertJsonCount(30, 'data')->assertJsonPath('meta.total', 105);
    }

    public function test_report_uses_tokyo_day_boundaries_and_validates_timezones(): void
    {
        $this->travelTo(now()->setDate(2026, 11, 15)->setTime(3, 0));
        $user = $this->player(['total_spins' => 2, 'total_wins' => 2, 'total_donated' => 46]);
        SpinLog::factory()->create(['user_id' => $user->id, 'project_id' => 1, 'sequence' => 1, 'created_at' => '2026-11-14 14:59:59']);
        SpinLog::factory()->create(['user_id' => $user->id, 'project_id' => 1, 'sequence' => 2, 'created_at' => '2026-11-14 15:00:00']);
        $this->getJson('/api/v1/me/report?timezone=Asia/Tokyo')->assertOk()
            ->assertJsonPath('history.12.amount', 23)->assertJsonPath('history.13.amount', 46);
        $this->getJson('/api/v1/me/report?timezone=invalid')->assertUnprocessable();
    }

    public function test_rankings_never_return_email_password_or_installation_credential(): void
    {
        $user = $this->player(['total_donated' => 100]);
        User::factory()->create(['total_donated' => 200]);
        $response = $this->getJson('/api/v1/rankings')->assertOk()->assertJsonPath('data.1.isYou', true);
        $this->assertArrayNotHasKey('email', $response->json('data.0'));
        $this->assertArrayNotHasKey('password', $response->json('data.0'));
        $this->assertArrayNotHasKey('installation_hash', $response->json('data.0'));
    }
}
