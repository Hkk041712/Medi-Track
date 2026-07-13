<?php
// backend/app/Models/User.php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasFactory, Notifiable, HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    // REMOVE THIS LINE - your table HAS timestamps
    // public $timestamps = false;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    // Role constants
    const ROLE_CUSTOMER = '0';
    const ROLE_ADMIN = '1';

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isCustomer(): bool
    {
        return $this->role === self::ROLE_CUSTOMER;
    }

    // Relationship with orders
    public function orders()
    {
        return $this->hasMany(customerOrdersModel::class, 'user_id');
    }

    // Get readable role name
    public function getRoleNameAttribute(): string
    {
        return $this->isAdmin() ? 'Administrator' : 'Customer';
    }
}
