<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AdminAdjustCoinsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user('admin')?->is_admin;
    }

    public function rules(): array
    {
        return ['amount' => ['required', 'integer', 'between:-1000000,1000000', 'not_in:0'],
            'reason' => ['required', 'string', 'max:300'], 'request_id' => ['required', 'uuid'], 'version' => ['required', 'integer', 'min:0'], 'confirm_adjustment' => ['accepted']];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['reason' => trim((string) $this->input('reason'))]);
    }

    public function messages(): array
    {
        return ['amount.required' => '調整する枚数を入力してください。', 'amount.integer' => '調整枚数は整数で入力してください。',
            'amount.between' => '1回の調整は−1,000,000〜1,000,000枚で入力してください。', 'amount.not_in' => '0以外の調整枚数を入力してください。',
            'reason.required' => '変更理由を入力してください。', 'reason.max' => '変更理由は300文字以内で入力してください。'];
    }
}
