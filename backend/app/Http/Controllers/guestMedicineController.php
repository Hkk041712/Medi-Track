<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\guestMedicineModel;

class guestMedicineController extends Controller
{
    public function index()
    {
        try {
            $medicines = DB::table('medicine')
                ->where('MAvailability', 1)
                ->orderBy('MCategory')
                ->orderBy('MName')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $medicines,
                'message' => 'Medicines retrieved successfully',
                'count' => $medicines->count()
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicines: ' . $e->getMessage(),
                'data' => [],
                'trace' => $e->getTraceAsString()
            ], 500);
        }
    }

    public function getCategories()
    {
        try {
            $categories = DB::table('medicine')
                ->where('MAvailability', 1)
                ->distinct()
                ->pluck('MCategory')
                ->sort()
                ->values()
                ->toArray();

            return response()->json([
                'success' => true,
                'data' => $categories,
                'message' => 'Categories retrieved successfully',
                'count' => count($categories)
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve categories: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    public function getByCategory($category)
    {
        try {
            $medicines = guestMedicineModel::where('MAvailability', 1)
                ->where('MCategory', $category)
                ->orderBy('MName')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $medicines,
                'message' => "Medicines in category '$category' retrieved successfully"
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicines by category: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    public function lowStock()
    {
        try {
            $medicines = guestMedicineModel::where('MAvailability', 1)
                ->where('MStock', '<=', 20)
                ->orderBy('MStock')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $medicines,
                'message' => 'Low stock medicines retrieved successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve low stock medicines: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    public function show($code)
    {
        try {
            $medicine = guestMedicineModel::where('MCode', $code)
                ->where('MAvailability', 1)
                ->first();

            if (!$medicine) {
                return response()->json([
                    'success' => false,
                    'message' => 'Medicine not found',
                    'data' => null
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $medicine,
                'message' => 'Medicine retrieved successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicine: ' . $e->getMessage(),
                'data' => null
            ], 500);
        }
    }

    public function search(Request $request)
    {
        try {
            $query = $request->get('q');

            if (!$query) {
                return response()->json([
                    'success' => false,
                    'message' => 'Search query is required',
                    'data' => []
                ], 400);
            }

            $medicines = guestMedicineModel::where('MAvailability', 1)
                ->where(function ($q) use ($query) {
                    $q->where('MName', 'LIKE', "%{$query}%")
                        ->orWhere('MCode', 'LIKE', "%{$query}%")
                        ->orWhere('MCategory', 'LIKE', "%{$query}%");
                })
                ->orderBy('MName')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $medicines,
                'message' => 'Search results retrieved successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Search failed: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }

    public function statistics()
    {
        try {
            $totalMedicines = guestMedicineModel::where('MAvailability', 1)->count();
            $totalStock = guestMedicineModel::where('MAvailability', 1)->sum('MStock');
            $totalValue = guestMedicineModel::where('MAvailability', 1)
                ->selectRaw('SUM(MPrice * MStock) as total_value')
                ->first()->total_value;

            $categories = guestMedicineModel::where('MAvailability', 1)
                ->select('MCategory')
                ->selectRaw('COUNT(*) as count')
                ->selectRaw('SUM(MStock) as total_stock')
                ->groupBy('MCategory')
                ->get();

            $lowStockCount = guestMedicineModel::where('MAvailability', 1)
                ->where('MStock', '<=', 20)
                ->count();

            return response()->json([
                'success' => true,
                'data' => [
                    'total_medicines' => $totalMedicines,
                    'total_stock' => $totalStock,
                    'total_value' => $totalValue,
                    'categories' => $categories,
                    'low_stock_count' => $lowStockCount
                ],
                'message' => 'Statistics retrieved successfully'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve statistics: ' . $e->getMessage(),
                'data' => []
            ], 500);
        }
    }
}
