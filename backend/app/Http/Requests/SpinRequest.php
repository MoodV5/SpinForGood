<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SpinRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return ['requestId' => ['required', 'uuid'], 'bet' => ['required', 'integer', Rule::in(config('game.bets'))], 'projectId' => ['required', 'integer', 'exists:projects,id']];
    }
}
