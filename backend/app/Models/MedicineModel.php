<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class MedicineModel extends Model
{
    use HasFactory;
    public $timestamps = false;

    protected $table = 'medicine';

    protected $primaryKey = 'MCode';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'MCode',
        'MName',
        'MCategory',
        'MPrice',
        'MStock',
        'MAvailability',
        'MStart_Validation',
        'MEnd_Validation',
    ];

    protected $casts = [
        'MPrice' => 'decimal:2',
        'MStock' => 'integer',
        'MAvailability' => 'boolean',
        'MStart_Validation' => 'datetime',
        'MEnd_Validation' => 'datetime',
    ];

    protected $hidden = [];

    public function getFormattedPriceAttribute()
    {
        return '$' . number_format($this->MPrice, 2);
    }

    public function getInStockAttribute()
    {
        return $this->MStock > 0 && $this->MAvailability;
    }

    public function getIsLowStockAttribute()
    {
        return $this->MStock <= 50;
    }

    public function getIsValidAttribute()
    {
        $now = now();

        if ($this->MStart_Validation && $this->MStart_Validation > $now) {
            return false;
        }

        if ($this->MEnd_Validation && $this->MEnd_Validation < $now) {
            return false;
        }

        return true;
    }

    public function getStockStatusAttribute()
    {
        if (!$this->MAvailability) {
            return 'unavailable';
        }

        if ($this->MStock === 0) {
            return 'out_of_stock';
        }

        if ($this->MStock <= 50) {
            return 'low_stock';
        }

        if ($this->MStock <= 200) {
            return 'medium_stock';
        }

        return 'high_stock';
    }

    public function scopeAvailable($query)
    {
        return $query->where('MAvailability', true)
            ->where('MStock', '>', 0);
    }

    public function scopeByCategory($query, $category)
    {
        return $query->where('MCategory', $category);
    }

    public function scopeMinStock($query, $minStock = 0)
    {
        return $query->where('MStock', '>=', $minStock);
    }

    public function scopePriceRange($query, $minPrice = 0, $maxPrice = null)
    {
        $query = $query->where('MPrice', '>=', $minPrice);

        if ($maxPrice !== null) {
            $query = $query->where('MPrice', '<=', $maxPrice);
        }

        return $query;
    }

    public function scopeValid($query)
    {
        $now = now();

        return $query->where(function ($q) use ($now) {
            $q->whereNull('MStart_Validation')
                ->orWhere('MStart_Validation', '<=', $now);
        })->where(function ($q) use ($now) {
            $q->whereNull('MEnd_Validation')
                ->orWhere('MEnd_Validation', '>=', $now);
        });
    }

    public function scopeSearch($query, $searchTerm)
    {
        return $query->where('MName', 'LIKE', "%{$searchTerm}%")
            ->orWhere('MCode', 'LIKE', "%{$searchTerm}%");
    }
}
