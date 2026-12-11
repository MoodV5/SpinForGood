<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    private function registration(array $overrides = []): array
    {
        return array_replace(['name' => 'Sora', 'email' => 'sora@example.test', 'password' => 'test-password-123', 'password_confirmation' => 'test-password-123'], $overrides);
    }

    private function resetAuthentication(): void
    {
        $this->app['auth']->forgetGuards();
    }

    public function test_signup_creates_a_registered_player_with_hashed_password_and_one_initial_credit(): void
    {
        $response = $this->postJson('/api/v1/auth/signup', $this->registration(['email' => ' SORA@EXAMPLE.TEST ']))->assertCreated();
        $user = User::sole();
        $this->assertFalse($user->is_guest);
        $this->assertSame('sora@example.test', $user->email);
        $this->assertTrue(Hash::check('test-password-123', $user->password));
        $this->assertSame(1000, $user->coins);
        $this->assertDatabaseHas('coin_transactions', ['user_id' => $user->id, 'type' => 'initial', 'amount' => 1000, 'balance_after' => 1000]);
        $this->assertDatabaseCount('coin_transactions', 1);
        $this->withToken($response->json('token'))->getJson('/api/v1/me')->assertOk()
            ->assertJsonPath('profile.isGuest', false)->assertJsonPath('profile.id', $user->id)
            ->assertJsonMissingPath('profile.password')->assertJsonMissingPath('profile.installation_hash');
    }

    public function test_signup_rejects_invalid_confirmation_short_password_and_duplicate_email(): void
    {
        $this->postJson('/api/v1/auth/signup', $this->registration(['password_confirmation' => 'different']))
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->postJson('/api/v1/auth/signup', $this->registration(['password' => 'short', 'password_confirmation' => 'short']))
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->assertDatabaseCount('users', 0);
        User::factory()->create(['email' => 'sora@example.test', 'is_guest' => false]);
        $this->postJson('/api/v1/auth/signup', $this->registration())->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseCount('users', 1);
    }

    public function test_login_normalizes_email_and_rejects_wrong_credentials_without_issuing_a_token(): void
    {
        $user = User::factory()->create(['email' => 'sora@example.test', 'password' => 'test-password-123', 'is_guest' => false, 'coins' => 321]);
        foreach (['missing@example.test', $user->email] as $email) {
            $this->postJson('/api/v1/auth/login', ['email' => $email, 'password' => 'wrong'])->assertUnprocessable()->assertJsonPath('code', 'INVALID_CREDENTIALS');
        }
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $response = $this->postJson('/api/v1/auth/login', ['email' => ' SORA@EXAMPLE.TEST ', 'password' => 'test-password-123'])->assertOk();
        $this->withToken($response->json('token'))->getJson('/api/v1/me')->assertOk()->assertJsonPath('state.coins', 321);
    }

    public function test_logout_revokes_only_the_current_device_token(): void
    {
        $user = User::factory()->create(['is_guest' => false]);
        $first = $user->createToken('first-device')->plainTextToken;
        $second = $user->createToken('second-device')->plainTextToken;
        $this->withToken($first)->postJson('/api/v1/auth/logout')->assertOk();
        $this->resetAuthentication();
        $this->withToken($first)->getJson('/api/v1/me')->assertUnauthorized();
        $this->resetAuthentication();
        $this->withToken($second)->getJson('/api/v1/me')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_guest_conversion_preserves_balance_and_logout_disables_bootstrap_access_to_registered_data(): void
    {
        $key = (string) Str::uuid();
        $guest = $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertOk();
        $user = User::sole();
        $user->coins = 135;
        $user->save();
        $this->withToken($guest->json('token'))->postJson('/api/v1/auth/register', $this->registration())->assertOk();
        $this->assertSame(135, $user->fresh()->coins);
        $this->assertFalse($user->fresh()->is_guest);
        $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertUnauthorized();
        $this->withToken($guest->json('token'))->postJson('/api/v1/auth/logout')->assertOk();
        $this->resetAuthentication();
        $this->withToken($guest->json('token'))->getJson('/api/v1/me')->assertUnauthorized();
        $newGuest = $this->postJson('/api/v1/auth/guest', ['installationKey' => $key])->assertOk();
        $this->assertNotSame($guest->json('userId'), $newGuest->json('userId'));
        $this->assertSame(135, $user->fresh()->coins);
    }

    public function test_login_attempts_are_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 10; $attempt++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'missing@example.test', 'password' => 'wrong'])->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/login', ['email' => 'missing@example.test', 'password' => 'wrong'])->assertTooManyRequests();
    }
}
