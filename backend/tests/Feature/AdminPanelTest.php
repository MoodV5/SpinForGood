<?php

namespace Tests\Feature;

use App\Models\AdminAuditLog;
use App\Models\CoinTransaction;
use App\Models\SpinLog;
use App\Models\User;
use App\Services\GameService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    private function administrator(): User
    {
        return User::factory()->create(['is_admin' => true, 'is_guest' => false, 'password' => 'admin-password-123']);
    }

    private function adjustment(User $user, array $overrides = []): array
    {
        return array_replace(['amount' => 100, 'reason' => 'テスト補填', 'version' => $user->version ?? 0, 'request_id' => (string) Str::uuid(), 'confirm_adjustment' => '1'], $overrides);
    }

    public function test_anonymous_visitors_cannot_read_or_modify_users(): void
    {
        $user = User::factory()->create();
        $this->get('/admin')->assertRedirect('/admin/login');
        $this->get('/admin/users')->assertRedirect('/admin/login');
        $this->get('/admin/users/'.$user->id)->assertRedirect('/admin/login');
        $this->patch('/admin/users/'.$user->id, ['name' => 'Changed'])->assertRedirect('/admin/login');
        $this->post('/admin/users/'.$user->id.'/coins', $this->adjustment($user))->assertRedirect('/admin/login');
        $this->post('/admin/users/'.$user->id.'/status', [])->assertRedirect('/admin/login');
        $this->assertSame(1000, $user->fresh()->coins);
    }

    public function test_only_active_registered_administrators_can_log_in(): void
    {
        $user = User::factory()->create(['password' => 'admin-password-123', 'is_guest' => false]);
        $this->post('/admin/login', ['email' => $user->email, 'password' => 'admin-password-123'])->assertSessionHasErrors('email');
        $this->assertGuest('admin');
        $admin = $this->administrator();
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->post('/admin/login', ['email' => ' '.strtoupper($admin->email).' ', 'password' => 'admin-password-123'])->assertRedirect('/admin/users');
        $this->assertAuthenticatedAs($admin, 'admin');
        $this->post('/admin/logout')->assertRedirect('/admin/login');
        $this->assertGuest('admin');
        $admin->is_suspended = true;
        $admin->save();
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'admin-password-123'])->assertSessionHasErrors('email');
        $this->assertGuest('admin');
    }

    public function test_non_admin_sessions_and_demoted_admin_sessions_are_rejected(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user, 'admin')->get('/admin/users')->assertForbidden();
        $admin = $this->administrator();
        $this->actingAs($admin, 'admin')->get('/admin/users')->assertOk();
        $admin->is_admin = false;
        $admin->save();
        $this->get('/admin/users')->assertForbidden();
    }

    public function test_admin_cookie_does_not_authenticate_the_mobile_api(): void
    {
        $admin = $this->administrator();
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'admin-password-123'])->assertRedirect();
        $this->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_login_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post('/admin/login', ['email' => 'missing@example.test', 'password' => 'wrong'])->assertSessionHasErrors('email');
        }
        $this->post('/admin/login', ['email' => 'missing@example.test', 'password' => 'wrong'])->assertTooManyRequests();
    }

    public function test_directory_supports_search_filters_sorting_pagination_and_empty_results(): void
    {
        $admin = $this->administrator();
        $first = User::factory()->create(['name' => '検索対象', 'email' => 'find@example.test', 'is_guest' => false, 'coins' => 4321]);
        $second = User::factory()->create(['name' => '停止ゲスト', 'email' => null, 'is_guest' => true, 'is_suspended' => true]);
        $this->actingAs($admin, 'admin');
        $this->get('/admin/users?q=find@example.test')->assertOk()->assertSee('検索対象')->assertDontSee('停止ゲスト');
        $this->get('/admin/users?q='.$first->id)->assertOk()->assertSee('検索対象');
        $this->get('/admin/users?type=guest&status=suspended')->assertSee('停止ゲスト')->assertDontSee('検索対象');
        $this->get('/admin/users?type=admin')->assertDontSee('停止ゲスト')->assertDontSee('検索対象');
        $this->get('/admin/users?q=does-not-exist')->assertOk()->assertSee('条件に一致するユーザーがいません');
        User::factory()->count(22)->create(['is_guest' => false]);
        $this->get('/admin/users?type=registered&sort=coins')->assertOk()->assertSee('検索対象')->assertSee('page=2', false);
        $this->get('/admin/users?type=registered&sort=coins&page=2')->assertOk()->assertDontSee('検索対象');
        $this->get('/admin/users?sort=unsafe')->assertSessionHasErrors('sort');
    }

    public function test_user_details_include_only_the_selected_players_history_and_escape_markup(): void
    {
        $user = User::factory()->create(['name' => '<script>alert(1)</script>']);
        SpinLog::factory()->create(['user_id' => $user->id, 'project_name' => '本人の履歴']);
        SpinLog::factory()->create(['project_name' => '他人の履歴']);
        CoinTransaction::factory()->create(['user_id' => $user->id]);
        $this->actingAs($this->administrator(), 'admin')->get('/admin/users/'.$user->id)->assertOk()
            ->assertSee('本人の履歴')->assertDontSee('他人の履歴')->assertSee('&lt;script&gt;', false)->assertDontSee('<script>alert', false)
            ->assertDontSee($user->password, false)->assertHeader('X-Frame-Options', 'DENY');
        $this->get('/admin/users/9999999')->assertNotFound();
    }

    public function test_profile_edit_records_before_and_after_without_accepting_privilege_or_balance_fields(): void
    {
        $admin = $this->administrator();
        $user = User::factory()->create(['is_guest' => false, 'email_verified_at' => now()]);
        $oldPassword = $user->password;
        $this->actingAs($admin, 'admin')->patch('/admin/users/'.$user->id, ['name' => '変更した名前', 'email' => 'NEW@example.test', 'reason' => '本人の依頼', 'version' => 0,
            'is_admin' => true, 'coins' => 999999, 'total_donated' => 9999, 'password' => 'changed-password'])->assertRedirect('/admin/users/'.$user->id);
        $user->refresh();
        $this->assertSame('変更した名前', $user->name);
        $this->assertSame('new@example.test', $user->email);
        $this->assertNull($user->email_verified_at);
        $this->assertFalse($user->is_admin);
        $this->assertSame(1000, $user->coins);
        $this->assertSame(0, $user->total_donated);
        $this->assertSame($oldPassword, $user->password);
        $this->assertSame(1, $user->version);
        $audit = AdminAuditLog::sole();
        $this->assertSame($admin->id, $audit->admin_id);
        $this->assertSame('本人の依頼', $audit->reason);
        $this->assertSame('変更した名前', $audit->details['after']['name']);
    }

    public function test_profile_validation_preserves_guest_credentials_and_rejects_duplicate_email(): void
    {
        $admin = $this->administrator();
        $guest = User::factory()->create(['email' => null, 'password' => null, 'is_guest' => true]);
        $this->actingAs($admin, 'admin')->patch('/admin/users/'.$guest->id, ['name' => 'ゲスト更新', 'reason' => '訂正', 'version' => 0])->assertRedirect();
        $this->assertTrue($guest->fresh()->is_guest);
        $this->assertNull($guest->fresh()->email);
        $this->patch('/admin/users/'.$guest->id, ['name' => 'ゲスト更新', 'email' => 'new@example.test', 'reason' => '訂正', 'version' => 1])->assertSessionHasErrors('email');
        $registered = User::factory()->create(['is_guest' => false]);
        $this->patch('/admin/users/'.$registered->id, ['name' => '登録', 'email' => $admin->email, 'reason' => '訂正', 'version' => 0])->assertSessionHasErrors('email');
    }

    public function test_coin_adjustment_is_atomic_audited_and_idempotent(): void
    {
        $admin = $this->administrator();
        $user = User::factory()->create(['total_spins' => 5, 'total_donated' => 123]);
        $payload = $this->adjustment($user);
        $this->actingAs($admin, 'admin')->post('/admin/users/'.$user->id.'/coins', $payload)->assertRedirect();
        $this->post('/admin/users/'.$user->id.'/coins', $payload)->assertRedirect();
        $user->refresh();
        $this->assertSame(1100, $user->coins);
        $this->assertSame(1, $user->version);
        $this->assertSame(5, $user->total_spins);
        $this->assertSame(123, $user->total_donated);
        $this->assertDatabaseCount('coin_transactions', 1);
        $this->assertDatabaseCount('admin_audit_logs', 1);
        $this->assertDatabaseHas('coin_transactions', ['type' => 'admin_adjustment', 'amount' => 100, 'balance_after' => 1100]);
        $this->post('/admin/users/'.$user->id.'/coins', [...$payload, 'amount' => 200])->assertSessionHasErrors('amount');
        $this->assertSame(1100, $user->fresh()->coins);
    }

    public function test_invalid_coin_adjustments_and_stale_edits_do_not_change_data(): void
    {
        $user = User::factory()->create();
        $this->actingAs($this->administrator(), 'admin');
        foreach ([0, -1001, 1000001, '1.5'] as $amount) {
            $this->post('/admin/users/'.$user->id.'/coins', $this->adjustment($user, ['amount' => $amount]))->assertSessionHasErrors('amount');
        }
        $this->post('/admin/users/'.$user->id.'/coins', $this->adjustment($user, ['reason' => '   ']))->assertSessionHasErrors('reason');
        $this->post('/admin/users/'.$user->id.'/coins', $this->adjustment($user, ['confirm_adjustment' => '0']))->assertSessionHasErrors('confirm_adjustment');
        $this->post('/admin/users/'.$user->id.'/coins', $this->adjustment($user, ['version' => 99]))->assertSessionHasErrors('version');
        $this->assertSame(1000, $user->fresh()->coins);
        $this->assertDatabaseCount('coin_transactions', 0);
        $this->assertDatabaseCount('admin_audit_logs', 0);
    }

    public function test_suspension_blocks_existing_mobile_tokens_login_guest_bootstrap_and_game_service_until_reactivation(): void
    {
        $admin = $this->administrator();
        $user = User::factory()->create(['is_guest' => false, 'password' => 'player-password-123']);
        $token = $user->createToken('mobile')->plainTextToken;
        $this->actingAs($admin, 'admin')->post('/admin/users/'.$user->id.'/status', ['suspended' => '1', 'version' => 0, 'reason' => '確認中', 'confirm_status' => '1'])->assertRedirect();
        $this->assertTrue($user->fresh()->is_suspended);
        $this->withToken($token)->getJson('/api/v1/me')->assertForbidden()->assertJsonPath('code', 'ACCOUNT_SUSPENDED');
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'player-password-123'])->assertForbidden();
        try {
            app(GameService::class)->refill($user, (string) Str::uuid());
            $this->fail('Suspended players cannot refill.');
        } catch (HttpResponseException $exception) {
            $this->assertSame(403, $exception->getResponse()->getStatusCode());
        }
        $this->actingAs($admin, 'admin')->post('/admin/users/'.$user->id.'/status', ['suspended' => '0', 'version' => 1, 'reason' => '確認完了', 'confirm_status' => '1'])->assertRedirect();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();
        $key = (string) Str::uuid();
        User::factory()->create(['is_suspended' => true, 'is_guest' => true, 'installation_hash' => hash('sha256', $key)]);
        $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertForbidden();
        $this->assertDatabaseCount('admin_audit_logs', 2);
    }

    public function test_administrator_accounts_cannot_be_suspended_from_the_panel(): void
    {
        $admin = $this->administrator();
        $this->actingAs($admin, 'admin')->post('/admin/users/'.$admin->id.'/status', ['suspended' => 1, 'version' => 0, 'reason' => 'test', 'confirm_status' => 1])->assertSessionHasErrors('suspended');
        $this->assertFalse($admin->fresh()->is_suspended);
    }

    public function test_administrator_creation_has_no_public_signup_and_hides_the_password(): void
    {
        $this->artisan('admin:create', ['--email' => 'staff@example.test', '--name' => '運営担当'])
            ->expectsQuestion('パスワード（10〜128文字、入力は非表示）', 'staff-password-123')
            ->expectsQuestion('パスワードをもう一度入力', 'staff-password-123')->assertSuccessful();
        $user = User::where('email', 'staff@example.test')->sole();
        $this->assertTrue($user->is_admin);
        $this->assertFalse($user->is_guest);
        $this->assertTrue(Hash::check('staff-password-123', $user->password));
        $this->assertDatabaseHas('coin_transactions', ['user_id' => $user->id, 'type' => 'initial', 'amount' => 1000]);
        $this->postJson('/api/v1/auth/signup', ['name' => 'Regular', 'email' => 'regular@example.test', 'password' => 'regular-password', 'password_confirmation' => 'regular-password', 'is_admin' => true])->assertCreated();
        $this->assertFalse(User::where('email', 'regular@example.test')->sole()->is_admin);
    }
}
