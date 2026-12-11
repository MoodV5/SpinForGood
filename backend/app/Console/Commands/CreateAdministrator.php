<?php

namespace App\Console\Commands;

use App\Models\CoinTransaction;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CreateAdministrator extends Command
{
    protected $signature = 'admin:create {--email= : Administrator email} {--name= : Display name}';

    protected $description = 'Create an administrator with a hidden password prompt, or promote a registered user';

    public function handle(): int
    {
        $email = mb_strtolower(trim((string) ($this->option('email') ?: $this->ask('管理者のメールアドレス'))));
        $validator = Validator::make(['email' => $email], ['email' => ['required', 'email', 'max:254']]);
        if ($validator->fails()) {
            $this->error('有効なメールアドレスを入力してください。');

            return self::FAILURE;
        }
        $existing = User::where('email', $email)->first();
        if ($existing) {
            if ($existing->is_guest || $existing->is_suspended) {
                $this->error('利用中の登録アカウントだけを管理者に指定できます。');

                return self::FAILURE;
            }
            if (! $this->confirm('既存のアカウント '.$email.' に管理者権限を付与しますか？')) {
                return self::FAILURE;
            }
            $existing->is_admin = true;
            $existing->save();
        } else {
            $name = trim((string) ($this->option('name') ?: $this->ask('管理者の表示名')));
            $password = (string) $this->secret('パスワード（10〜128文字、入力は非表示）');
            $confirmation = (string) $this->secret('パスワードをもう一度入力');
            $validator = Validator::make(['name' => $name, 'password' => $password, 'password_confirmation' => $confirmation], ['name' => ['required', 'string', 'max:40'], 'password' => ['required', 'string', 'min:10', 'max:128', 'confirmed']]);
            if ($validator->fails()) {
                $this->error('表示名は1〜40文字、パスワードは10〜128文字で、確認用と一致する値を入力してください。');

                return self::FAILURE;
            }
            DB::transaction(function () use ($name, $email, $password): void {
                $user = new User(['name' => $name, 'email' => $email, 'password' => $password]);
                $user->is_admin = true;
                $user->is_guest = false;
                $user->save();
                $user->refresh();
                CoinTransaction::create(['user_id' => $user->id, 'request_id' => (string) Str::uuid(), 'type' => 'initial', 'amount' => $user->coins, 'balance_after' => $user->coins]);
            }, 5);
        }
        $this->info('管理者を設定しました。/admin/login からログインしてください。');

        return self::SUCCESS;
    }
}
