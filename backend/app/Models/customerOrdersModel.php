<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class customerOrdersModel extends Model
{
    use HasFactory;

    protected $table = 'orders';

    protected $fillable = [
        'user_id',
        'order_number',
        'subtotal',
        'shipping',
        'tax',
        'total',
        'status',
        'shipping_address'
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'shipping' => 'decimal:2',
        'tax' => 'decimal:2',
        'total' => 'decimal:2',
        'created_at' => 'datetime',
        'updated_at' => 'datetime'
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class, 'order_id');
    }

    public static function generateOrderNumber()
    {
        $prefix = 'ORD-';
        $latest = self::where('order_number', 'like', $prefix . '%')
            ->orderBy('id', 'desc')
            ->first();

        if ($latest) {
            $parts = explode('-', $latest->order_number);
            $number = isset($parts[1]) ? intval($parts[1]) + 1 : 1;
        } else {
            $number = 1;
        }

        $suffix = rand(100, 999);

        return $prefix . str_pad($number, 5, '0', STR_PAD_LEFT) . '-' . $suffix;
    }

    public function scopeForUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }

    public function scopeWithStatus($query, $status)
    {
        return $query->where('status', $status);
    }

    public function getFormattedTotalAttribute()
    {
        return '$' . number_format($this->total, 2);
    }

    public function getStatusTextAttribute()
    {
        $statusMap = [
            'pending' => 'Pending',
            'processing' => 'Processing',
            'shipped' => 'Shipped',
            'delivered' => 'Delivered',
            'cancelled' => 'Cancelled'
        ];

        return $statusMap[$this->status] ?? ucfirst($this->status);
    }

    public function getCanCancelAttribute()
    {
        return in_array($this->status, ['pending', 'processing']);
    }
}
