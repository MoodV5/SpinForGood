<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'password', 'installation_hash'])]
#[Hidden(['password', 'remember_token', 'installation_hash', 'admin_auth_version'])]
class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return ['email_verified_at' => 'datetime', 'password' => 'hashed', 'is_guest' => 'boolean', 'is_admin' => 'boolean', 'is_suspended' => 'boolean', 'admin_auth_version' => 'integer', 'coins' => 'integer', 'total_spins' => 'integer', 'total_wins' => 'integer', 'total_donated' => 'integer', 'version' => 'integer'];
    }
}
