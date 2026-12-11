<?php

namespace App\Http\Requests;

class AdminLoginRequest extends LoginRequest
{
    public function messages(): array
    {
        return ['email.required' => 'メールアドレスを入力してください。', 'email.email' => '有効なメールアドレスを入力してください。', 'password.required' => 'パスワードを入力してください。'];
    }
}
