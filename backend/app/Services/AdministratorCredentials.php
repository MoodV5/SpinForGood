<?php

namespace App\Services;

use App\Models\AdminAuditLog;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdministratorCredentials
{
    /** @param array{name: string, email: string, password: string, reason: string} $credentials */
    public function reset(User $administrator, #[\SensitiveParameter] array $credentials, ?int $version = null, #[\SensitiveParameter] ?string $currentPassword = null): void
    {
        DB::transaction(function () use ($administrator, $credentials, $version, $currentPassword): void {
            $user = User::query()->lockForUpdate()->findOrFail($administrator->id);
            if (! $user->is_admin || $user->is_guest) {
                throw ValidationException::withMessages(['email' => '管理者アカウントを選択してください。']);
            }
            if ($version !== null && $user->version !== $version) {
                throw ValidationException::withMessages(['version' => 'アカウント情報が更新されています。ページを再読み込みしてください。']);
            }
            if ($currentPassword !== null && ! Hash::check($currentPassword, $user->password)) {
                throw ValidationException::withMessages(['current_password' => '現在のパスワードが違います。']);
            }
            $before = $user->only(['name', 'email']);
            $oldEmail = $user->email;
            $user->name = $credentials['name'];
            $user->email = $credentials['email'];
            $user->password = $credentials['password'];
            $user->remember_token = Str::random(60);
            $user->installation_hash = null;
            $user->is_suspended = false;
            $user->admin_auth_version++;
            $user->version++;
            if ($oldEmail !== $user->email) {
                $user->email_verified_at = null;
            }
            $user->save();
            $user->tokens()->delete();
            DB::table('password_reset_tokens')->whereIn('email', [$oldEmail, $user->email])->delete();
            if (config('session.driver') === 'database') {
                DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $user->id)->delete();
            }
            AdminAuditLog::create(['admin_id' => $user->id, 'user_id' => $user->id, 'action' => 'admin_credentials_reset', 'reason' => $credentials['reason'],
                'details' => ['before' => $before, 'after' => $user->only(['name', 'email']), 'password_changed' => true, 'sessions_revoked' => true]]);
        }, 5);
    }
}
