<?php

use App\Http\Controllers\guestMedicineController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\MedicineController;
use App\Http\Controllers\customerOrderController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\reportsController;
use App\Http\Controllers\MedicineOrderStatsController;


Route::post('register', [RegisterController::class, 'register']);
Route::post('login', [LoginController::class, 'login']);

Route::prefix('guest/medicines')->group(function () {
    Route::get('/', [guestMedicineController::class, 'index']);
    Route::get('/categories', [guestMedicineController::class, 'getCategories']);
    Route::get('/category/{category}', [guestMedicineController::class, 'getByCategory']);
    Route::get('/low-stock', [guestMedicineController::class, 'lowStock']);
    Route::get('/statistics', [guestMedicineController::class, 'statistics']);
    Route::get('/{code}', [guestMedicineController::class, 'show']);
    Route::get('/search', [guestMedicineController::class, 'search']);
});

Route::prefix('medicines')->group(function () {
    Route::get('/', [MedicineController::class, 'index']);
    Route::get('/featured', [MedicineController::class, 'featured']);
    Route::get('/statistics', [MedicineController::class, 'statistics']);
    Route::get('/categories', [MedicineController::class, 'categories']);
    Route::get('/category/{category}', [MedicineController::class, 'byCategory']);
    Route::get('/{code}', [MedicineController::class, 'show']);
    Route::get('/search', [MedicineController::class, 'search']);
});

Route::get('test', function () {
    return response()->json([
        'success' => true,
        'message' => 'API is working!',
        'data' => [
            'timestamp' => now(),
            'version' => '1.0.0'
        ]
    ]);
});


Route::middleware('auth:sanctum')->group(function () {
    Route::post('logout', [LoginController::class, 'logout']);
    Route::get('user', [LoginController::class, 'user']);
    Route::prefix('orders')->group(function () {
        Route::get('/', [customerOrderController::class, 'index']);
        Route::get('/statistics', [customerOrderController::class, 'statistics']);
        Route::get('/recent', [customerOrderController::class, 'recent']);
        Route::get('/dashboard-stats', [customerOrderController::class, 'dashboardStats']);
        Route::post('/', [customerOrderController::class, 'store']);
        Route::get('/{id}', [customerOrderController::class, 'show']);
        Route::post('/{id}/cancel', [customerOrderController::class, 'cancel']);
        Route::get('/{id}/track', [customerOrderController::class, 'track']);
    });

    Route::prefix('admin')->group(function () {
        Route::prefix('user-order-stats')->group(function () {
            Route::get('/', [App\Http\Controllers\userOrderStatsController::class, 'index']);
            Route::get('/summary', [App\Http\Controllers\userOrderStatsController::class, 'summary']);
            Route::get('/export', [App\Http\Controllers\userOrderStatsController::class, 'export']);
            Route::get('/{userId}', [App\Http\Controllers\userOrderStatsController::class, 'show']);
        });
        Route::get('/dashboard', [AdminController::class, 'adminDashboard']);
        Route::prefix('users')->group(function () {
            Route::get('/', [UserController::class, 'index']);
            Route::get('/recent', [UserController::class, 'recent']);
            Route::get('/stats', [UserController::class, 'userStats']);
            Route::get('/{id}', [UserController::class, 'show']);
            Route::post('/', [UserController::class, 'store']);
            Route::put('/{id}', [UserController::class, 'update']);
            Route::put('/{id}/role', [UserController::class, 'updateRole']);
            Route::delete('/{id}', [UserController::class, 'destroy']);
            Route::get('/search', [UserController::class, 'search']);
        });
        Route::prefix('medicines')->group(function () {
            Route::get('/all', [MedicineController::class, 'adminIndex']);
            Route::get('/low-stock', [MedicineController::class, 'lowStock']);
            Route::get('/out-of-stock', [MedicineController::class, 'outOfStock']);
            Route::get('/stats', [MedicineController::class, 'adminStats']);
            Route::post('/', [MedicineController::class, 'store']);
            Route::put('/{code}', [MedicineController::class, 'update']);
            Route::put('/{code}/stock', [MedicineController::class, 'updateStock']);
            Route::delete('/{code}', [MedicineController::class, 'destroy']);
        });

        Route::prefix('orders')->group(function () {
            Route::get('/all', [customerOrderController::class, 'adminIndex']);
            Route::get('/stats', [customerOrderController::class, 'adminStatistics']);
            Route::get('/today', [customerOrderController::class, 'todayOrders']);
            Route::get('/{id}', [customerOrderController::class, 'adminShow']);
            Route::put('/{id}/status', [customerOrderController::class, 'updateStatus']);
        });

        Route::prefix('reports')->group(function () {
            Route::get('/dashboard-stats', [reportsController::class, 'dashboardStats']);
            Route::get('/monthly', [reportsController::class, 'monthlyReport']);
            Route::post('/generate', [reportsController::class, 'generateReport']);
            Route::get('/list', [reportsController::class, 'listReports']);
            Route::delete('/{id}', [reportsController::class, 'deleteReport']);
        });
        Route::prefix('medicine-order-stats')->group(function () {
            Route::get('/', [MedicineOrderStatsController::class, 'index']);
            Route::get('/export', [MedicineOrderStatsController::class, 'export']);
        });

        Route::get('/orders/stats', [customerOrderController::class, 'adminStatistics']);
        Route::get('/medicines/stats', [MedicineController::class, 'adminStats']);
        Route::get('/users/stats', [UserController::class, 'userStats']);
    });
});

Route::fallback(function () {
    return response()->json([
        'success' => false,
        'message' => 'Endpoint not found. Please check the API documentation.',
        'status' => 404
    ], 404);
});
