<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\MedicineController;
use App\Http\Controllers\guestMedicineController;
use App\Http\Controllers\Auth\LoginController;

Route::get('/', function () {
    return 'MediTrack Backend API';
});

Route::get('/login', function () {
    return response()->json([
        'message' => 'API Login',
        'endpoint' => '/api/login',
        'method' => 'POST',
        'fields' => ['email', 'password']
    ]);
})->name('login'); 


Route::prefix('api/medicines')->group(function () {
    Route::get('/', [MedicineController::class, 'index']);
    Route::get('/featured', [MedicineController::class, 'featured']);
    Route::get('/statistics', [MedicineController::class, 'statistics']);
    Route::get('/categories', [MedicineController::class, 'categories']);
    Route::get('/category/{category}', [MedicineController::class, 'byCategory']);
    Route::get('/{code}', [MedicineController::class, 'show']);
    Route::get('/search', [MedicineController::class, 'search']);
});


Route::get('/api/test-medicines', function () {
    try {
        $count = \App\Models\MedicineModel::count();
        $sample = \App\Models\MedicineModel::first();

        return response()->json([
            'success' => true,
            'message' => 'Medicine model is working',
            'total_medicines' => $count,
            'sample_medicine' => $sample
        ]);
    } catch (\Exception $e) {
        return response()->json([
            'success' => false,
            'message' => 'Error accessing Medicine model',
            'error' => $e->getMessage()
        ], 500);
    }
});

Route::prefix('api/guest/medicines')->group(function () {
    Route::get('/', [guestMedicineController::class, 'index']);
    Route::get('/categories', [guestMedicineController::class, 'getCategories']);
    Route::get('/category/{category}', [guestMedicineController::class, 'getByCategory']);
    Route::get('/low-stock', [guestMedicineController::class, 'lowStock']);
    Route::get('/statistics', [guestMedicineController::class, 'statistics']);
    Route::get('/{code}', [guestMedicineController::class, 'show']);
    Route::get('/search', [guestMedicineController::class, 'search']);
});
