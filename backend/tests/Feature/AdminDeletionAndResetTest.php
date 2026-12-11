<?php

namespace Tests\Feature;

use App\Models\AdminAuditLog;
use App\Models\CoinTransaction;
use App\Models\SpinLog;
use App\Models\User;
use App\Services\AdministratorCredentials;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminDeletionAndResetTest extends TestCase
{
    use RefreshDatabase;

    private function administrator(): User
    {
        return User::factory()->create(['is_admin' => true, 'is_guest' => false, 'password' => 'admin-password-123']);
    }

    private function deletion(User $user, array $overrides = []): array
    {
        return array_replace(['reason' => '本人からの退会依頼', 'confirm_user_id' => $user->id, 'current_password' => 'admin-password-123', 'confirm_deletion' => '1', 'version' => $user->version ?? 0], $overrides);
    }

    private function credentials(array $overrides = []): array
    {
        return array_replace(['name' => '新しい管理者', 'email' => 'new-admin@example.test', 'current_password' => 'admin-password-123', 'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123', 'reason' => '登録情報を再設定', 'version' => 0], $overrides);
    }

    public function test_delete_settings_and_audit_require_an_administrator(): void
    {
        $user = User::factory()->create();
        $this->delete('/admin/users/'.$user->id, $this->deletion($user))->assertRedirect('/admin/login');
        $this->get('/admin/account')->assertRedirect('/admin/login');
        $this->patch('/admin/account', $this->credentials())->assertRedirect('/admin/login');
        $this->get('/admin/activity')->assertRedirect('/admin/login');
        $this->actingAs($user, 'admin')->delete('/admin/users/'.$user->id, $this->deletion($user))->assertForbidden();
        $this->get('/admin/account')->assertForbidden();
        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_deletion_removes_only_the_selected_user_and_their_data_but_preserves_audits(): void
    {
        $admin = $this->administrator();
        $user = User::factory()->create(['is_guest' => false]);
        $other = User::factory()->create();
        SpinLog::factory()->create(['user_id' => $user->id]);
        CoinTransaction::factory()->create(['user_id' => $user->id]);
        SpinLog::factory()->create(['user_id' => $other->id]);
        CoinTransaction::factory()->create(['user_id' => $other->id]);
        $token = $user->createToken('mobile')->plainTextToken;
        AdminAuditLog::create(['admin_id' => $admin->id, 'user_id' => $user->id, 'action' => 'profile_updated', 'reason' => '削除前の変更', 'details' => []]);
        DB::table('password_reset_tokens')->insert(['email' => $user->email, 'token' => 'test-token']);
        $this->actingAs($admin, 'admin')->delete('/admin/users/'.$user->id, $this->deletion($user))->assertRedirect('/admin/users');
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('spin_logs', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('coin_transactions', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertDatabaseHas('users', ['id' => $other->id]);
        $this->assertDatabaseHas('spin_logs', ['user_id' => $other->id]);
        $this->assertDatabaseHas('coin_transactions', ['user_id' => $other->id]);
        $this->assertDatabaseHas('admin_audit_logs', ['user_id' => $user->id, 'action' => 'user_deleted', 'admin_id' => $admin->id]);
        $this->assertDatabaseCount('admin_audit_logs', 2);
        $this->get('/admin/activity')->assertOk()->assertSee('削除済みユーザー #'.$user->id)->assertSee('本人からの退会依頼')->assertSee('削除前の変更');
        $this->get('/admin/users/'.$user->id)->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_delete_requires_correct_password_matching_id_reason_confirmation_and_current_version(): void
    {
        $user = User::factory()->create();
        $this->actingAs($this->administrator(), 'admin');
        foreach ([['current_password' => 'wrong'], ['confirm_user_id' => $user->id + 1], ['reason' => ' '], ['confirm_deletion' => '0'], ['version' => 99]] as $invalid) {
            $this->delete('/admin/users/'.$user->id, $this->deletion($user, $invalid))->assertSessionHasErrors();
            $this->assertDatabaseHas('users', ['id' => $user->id]);
        }
        $this->assertDatabaseCount('admin_audit_logs', 0);
        $this->assertNull(session('_old_input.current_password'));
    }

    public function test_deleting_any_administrator_or_former_audit_actor_is_rejected(): void
    {
        $admin = $this->administrator();
        $other = $this->administrator();
        $this->actingAs($admin, 'admin');
        foreach ([$admin, $other] as $target) {
            $this->delete('/admin/users/'.$target->id, $this->deletion($target))->assertSessionHasErrors('confirm_user_id');
            $this->get('/admin/users/'.$target->id)->assertDontSee('このユーザーを完全に削除する');
        }
        $former = User::factory()->create();
        AdminAuditLog::create(['admin_id' => $former->id, 'user_id' => $former->id, 'action' => 'profile_updated', 'reason' => '過去の操作', 'details' => []]);
        $this->delete('/admin/users/'.$former->id, $this->deletion($former))->assertSessionHasErrors('confirm_user_id');
        $this->assertDatabaseHas('users', ['id' => $former->id]);
    }

    public function test_admin_credentials_cannot_be_changed_through_the_regular_profile_editor(): void
    {
        $admin = $this->administrator();
        $this->actingAs($admin, 'admin')->patch('/admin/users/'.$admin->id, ['name' => '変更', 'email' => 'bypass@example.test', 'reason' => '変更', 'version' => 0])->assertSessionHasErrors('name');
        $this->assertNotSame('bypass@example.test', $admin->fresh()->email);
        $this->get('/admin/users/'.$admin->id)->assertOk()->assertSee('管理者設定を開く')->assertDontSee('プロフィールを保存');
    }

    public function test_account_reset_changes_credentials_preserves_game_data_and_revokes_tokens(): void
    {
        $admin = $this->administrator();
        $admin->coins = 123;
        $admin->total_spins = 7;
        $admin->save();
        $admin->createToken('first-device');
        $admin->createToken('second-device');
        $this->actingAs($admin, 'admin')->get('/admin/account')->assertOk()->assertSee('アカウントの再設定')->assertDontSee($admin->password, false);
        $this->patch('/admin/account', $this->credentials())->assertRedirect('/admin/login');
        $this->assertGuest('admin');
        $admin->refresh();
        $this->assertSame('新しい管理者', $admin->name);
        $this->assertSame('new-admin@example.test', $admin->email);
        $this->assertTrue(Hash::check('new-password-123', $admin->password));
        $this->assertFalse(Hash::check('admin-password-123', $admin->password));
        $this->assertSame(123, $admin->coins);
        $this->assertSame(7, $admin->total_spins);
        $this->assertTrue($admin->is_admin);
        $this->assertSame(1, $admin->admin_auth_version);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $audit = AdminAuditLog::sole();
        $this->assertSame('admin_credentials_reset', $audit->action);
        $this->assertStringNotContainsString('new-password-123', json_encode($audit->details));
        $this->assertStringNotContainsString('admin-password-123', json_encode($audit->details));
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'new-password-123'])->assertRedirect('/admin/users');
        $this->get('/admin/users')->assertOk();
    }

    public function test_invalid_account_reset_preserves_credentials_and_tokens(): void
    {
        $admin = $this->administrator();
        $other = User::factory()->create();
        $admin->createToken('mobile');
        $password = $admin->password;
        $this->actingAs($admin, 'admin');
        foreach ([['current_password' => 'wrong'], ['password_confirmation' => 'different'], ['email' => $other->email], ['version' => 99]] as $invalid) {
            $this->patch('/admin/account', $this->credentials($invalid))->assertSessionHasErrors();
        }
        $this->assertSame($password, $admin->fresh()->password);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseCount('admin_audit_logs', 0);
        $this->assertNull(session('_old_input.current_password'));
        $this->assertNull(session('_old_input.password'));
    }

    public function test_an_existing_admin_session_is_invalidated_after_a_reset_elsewhere(): void
    {
        $admin = $this->administrator();
        $other = $this->administrator();
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'admin-password-123'])->assertRedirect();
        app(AdministratorCredentials::class)->reset($admin, $this->credentials());
        $this->app['auth']->forgetGuards();
        $this->get('/admin/users')->assertRedirect('/admin/login');
        $this->assertGuest('admin');
        $this->post('/admin/login', ['email' => $other->email, 'password' => 'admin-password-123'])->assertRedirect();
        $this->get('/admin/users')->assertOk();
    }

    public function test_cli_reset_recovers_a_suspended_administrator_without_the_old_password(): void
    {
        $admin = $this->administrator();
        $admin->is_suspended = true;
        $admin->save();
        $admin->createToken('old-mobile');
        $this->artisan('admin:reset', ['--email' => $admin->email])
            ->expectsQuestion('新しい表示名', '復旧した管理者')
            ->expectsQuestion('新しいメールアドレス', 'recovered@example.test')
            ->expectsQuestion('新しいパスワード（10〜128文字、入力は非表示）', 'recovered-password-123')
            ->expectsQuestion('新しいパスワードをもう一度入力', 'recovered-password-123')
            ->expectsConfirmation('管理者 #'.$admin->id.' を再設定し、この管理者の全端末のログインを無効にしますか？', 'yes')->assertSuccessful();
        $admin->refresh();
        $this->assertSame('recovered@example.test', $admin->email);
        $this->assertTrue(Hash::check('recovered-password-123', $admin->password));
        $this->assertFalse($admin->is_suspended);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertDatabaseHas('admin_audit_logs', ['action' => 'admin_credentials_reset', 'user_id' => $admin->id]);
        $this->post('/admin/login', ['email' => $admin->email, 'password' => 'recovered-password-123'])->assertRedirect();
        $this->get('/admin/users')->assertOk();
    }

    public function test_cancelling_cli_reset_keeps_existing_credentials(): void
    {
        $admin = $this->administrator();
        $hash = $admin->password;
        $this->artisan('admin:reset', ['--email' => $admin->email])
            ->expectsQuestion('新しい表示名', '変更予定')
            ->expectsQuestion('新しいメールアドレス', $admin->email)
            ->expectsQuestion('新しいパスワード（10〜128文字、入力は非表示）', 'new-password-123')
            ->expectsQuestion('新しいパスワードをもう一度入力', 'new-password-123')
            ->expectsConfirmation('管理者 #'.$admin->id.' を再設定し、この管理者の全端末のログインを無効にしますか？', 'no')->assertFailed();
        $this->assertSame($hash, $admin->fresh()->password);
        $this->assertDatabaseCount('admin_audit_logs', 0);
    }

    public function test_cli_reset_rejects_invalid_credentials_and_non_administrators(): void
    {
        $admin = $this->administrator();
        $this->artisan('admin:reset', ['--email' => $admin->email])
            ->expectsQuestion('新しい表示名', '管理者')
            ->expectsQuestion('新しいメールアドレス', $admin->email)
            ->expectsQuestion('新しいパスワード（10〜128文字、入力は非表示）', 'short')
            ->expectsQuestion('新しいパスワードをもう一度入力', 'different')->assertFailed();
        $this->artisan('admin:reset', ['--email' => 'missing@example.test'])->assertFailed();
        $user = User::factory()->create();
        $this->artisan('admin:reset', ['--email' => $user->email])->assertFailed();
        $this->assertSame(0, $admin->fresh()->admin_auth_version);
        $this->assertDatabaseCount('admin_audit_logs', 0);
    }
}
