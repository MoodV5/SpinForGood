<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Project extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['goal' => 'integer', 'initial_amount' => 'integer', 'return_percent' => 'integer', 'luck_stars' => 'integer', 'is_active' => 'boolean'];
    }
}
