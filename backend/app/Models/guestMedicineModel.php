<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class guestMedicineModel extends Model
{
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
}
