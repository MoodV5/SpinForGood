<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SpinLog extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['result' => 'array', 'sequence' => 'integer', 'bet' => 'integer', 'raw_payout' => 'integer', 'payout' => 'integer', 'donation' => 'integer', 'return_percent' => 'integer', 'rules_version' => 'integer'];
    }
}
