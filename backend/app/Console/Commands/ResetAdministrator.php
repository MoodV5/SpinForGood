<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\AdministratorCredentials;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class ResetAdministrator extends Command
{
    protected $signature = 'admin:reset {--email= : Current administrator email}';

    protected $description = 'Reset an existing administrator email, name and password with hidden password prompts';

    public function handle(AdministratorCredentials $credentials): int
    {
        $administrators = User::where('is_admin', true)->orderBy('id')->get(['id', 'name', 'email']);
        if ($administrators->isEmpty()) {
            $this->error('管理者がいません。npm.cmd run backend:admin で作成してください。');

            return self::FAILURE;
        }
        $this->table(['ID', '表示名', '現在のメールアドレス'], $administrators->map(fn (User $user): array => [$user->id, $user->name, $user->email])->all());
        $email = mb_strtolower(trim((string) ($this->option('email') ?: $this->ask('再設定する管理者の現在のメールアドレス', $administrators->count() === 1 ? $administrators->first()->email : null))));
        $administrator = User::where('is_admin', true)->where('email', $email)->first();
        if (! $administrator || $administrator->is_guest) {
            $this->error('該当する管理者アカウントがありません。');

            return self::FAILURE;
        }
        $name = trim((string) $this->ask('新しい表示名', $administrator->name));
        $newEmail = mb_strtolower(trim((string) $this->ask('新しいメールアドレス', $administrator->email)));
        $password = (string) $this->secret('新しいパスワード（10〜128文字、入力は非表示）');
        $confirmation = (string) $this->secret('新しいパスワードをもう一度入力');
        $validator = Validator::make(['name' => $name, 'email' => $newEmail, 'password' => $password, 'password_confirmation' => $confirmation],
            ['name' => ['required', 'string', 'max:40'], 'email' => ['required', 'email', 'max:254', Rule::unique('users', 'email')->ignore($administrator->id)],
                'password' => ['required', 'string', 'min:10', 'max:128', 'confirmed']]);
        if ($validator->fails()) {
            $this->error('表示名は1〜40文字、未使用の有効なメールアドレス、確認用と一致する10〜128文字のパスワードを入力してください。');

            return self::FAILURE;
        }
        if (! $this->confirm('管理者 #'.$administrator->id.' を再設定し、この管理者の全端末のログインを無効にしますか？')) {
            $this->info('再設定をキャンセルしました。');

            return self::FAILURE;
        }
        $credentials->reset($administrator, ['name' => $name, 'email' => $newEmail, 'password' => $password, 'reason' => 'PC上の管理者再設定コマンドから実行'], $administrator->version);
        $this->info('管理者アカウントを再設定しました。/admin/login で新しい情報を使ってログインしてください。');

        return self::SUCCESS;
    }
}
