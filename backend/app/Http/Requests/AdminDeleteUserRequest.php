<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AdminDeleteUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user('admin')?->is_admin;
    }

    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'max:300'], 'confirm_user_id' => ['required', 'integer'],
            'current_password' => ['required', 'string', 'current_password:admin'], 'confirm_deletion' => ['accepted'], 'version' => ['required', 'integer', 'min:0']];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['reason' => trim((string) $this->input('reason'))]);
    }

    public function messages(): array
    {
        return ['reason.required' => '削除理由を入力してください。', 'reason.max' => '削除理由は300文字以内で入力してください。',
            'confirm_user_id.required' => '削除するユーザーのIDを入力してください。', 'confirm_user_id.integer' => 'ユーザーIDは数値で入力してください。',
            'current_password.required' => '管理者のパスワードを入力してください。', 'current_password.current_password' => '管理者のパスワードが違います。',
            'confirm_deletion.accepted' => '削除するデータを確認し、確認欄にチェックを入れてください。'];
    }
}
