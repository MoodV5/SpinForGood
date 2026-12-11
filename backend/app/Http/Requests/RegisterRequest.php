<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return ['name' => ['required', 'string', 'max:40'], 'email' => ['required', 'email', 'max:254', Rule::unique('users', 'email')], 'password' => ['required', 'string', 'min:10', 'max:128', 'confirmed']];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => mb_strtolower(trim((string) $this->input('email', '')))]);
    }

    public function messages(): array
    {
        return [
            'name.required' => '表示名を入力してください。',
            'name.max' => '表示名は40文字以内で入力してください。',
            'email.required' => 'メールアドレスを入力してください。',
            'email.email' => '有効なメールアドレスを入力してください。',
            'email.unique' => 'このメールアドレスは登録済みです。ログインしてください。',
            'password.required' => 'パスワードを入力してください。',
            'password.min' => 'パスワードは10文字以上で入力してください。',
            'password.confirmed' => '確認用のパスワードが一致しません。',
        ];
    }
}
