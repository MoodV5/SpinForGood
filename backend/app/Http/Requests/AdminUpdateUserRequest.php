<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminUpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user('admin')?->is_admin;
    }

    public function rules(): array
    {
        $user = $this->route('user');

        return ['name' => ['required', 'string', 'max:40'],
            'email' => $user->is_guest ? ['prohibited'] : ['required', 'email', 'max:254', Rule::unique(User::class)->ignore($user->id)],
            'version' => ['required', 'integer', 'min:0'], 'reason' => ['required', 'string', 'max:300']];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['name' => trim((string) $this->input('name')), 'reason' => trim((string) $this->input('reason'))]);
        if ($this->has('email')) {
            $this->merge(['email' => mb_strtolower(trim((string) $this->input('email')))]);
        }
    }

    public function messages(): array
    {
        return ['name.required' => '表示名を入力してください。', 'name.max' => '表示名は40文字以内で入力してください。', 'email.required' => 'メールアドレスを入力してください。',
            'email.email' => '有効なメールアドレスを入力してください。', 'email.unique' => 'このメールアドレスは別のユーザーが使用しています。',
            'email.prohibited' => 'ゲストのメールアドレスはアプリの新規登録から設定してください。',
            'reason.required' => '変更理由を入力してください。', 'reason.max' => '変更理由は300文字以内で入力してください。'];
    }
}
