<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user('admin')?->is_admin;
    }

    public function rules(): array
    {
        return ['name' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email', 'max:254', Rule::unique('users', 'email')->ignore($this->user('admin')->id)],
            'current_password' => ['required', 'string', 'current_password:admin'],
            'password' => ['required', 'string', 'min:10', 'max:128', 'confirmed'],
            'reason' => ['required', 'string', 'max:300'], 'version' => ['required', 'integer', 'min:0']];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['name' => trim((string) $this->input('name')), 'email' => mb_strtolower(trim((string) $this->input('email'))), 'reason' => trim((string) $this->input('reason'))]);
    }

    public function messages(): array
    {
        return ['name.required' => '表示名を入力してください。', 'name.max' => '表示名は40文字以内で入力してください。',
            'email.required' => 'メールアドレスを入力してください。', 'email.email' => '有効なメールアドレスを入力してください。', 'email.unique' => 'このメールアドレスは別のユーザーが使用しています。',
            'current_password.required' => '現在のパスワードを入力してください。', 'current_password.current_password' => '現在のパスワードが違います。',
            'password.required' => '新しいパスワードを入力してください。', 'password.min' => '新しいパスワードは10文字以上で入力してください。', 'password.max' => '新しいパスワードは128文字以内で入力してください。',
            'password.confirmed' => '確認用のパスワードが一致しません。', 'reason.required' => '変更理由を入力してください。'];
    }
}
