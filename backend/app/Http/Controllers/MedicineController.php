<?php

namespace App\Http\Controllers;

use App\Models\MedicineModel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;


class MedicineController extends Controller
{
    public function index(Request $request)
    {
        try {
            $query = MedicineModel::query();

            if ($request->has('category') && $request->category !== 'all') {
                $query->where('MCategory', $request->category);
            }

            if ($request->has('available') && $request->available === 'true') {
                $query->available();
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('MName', 'LIKE', "%{$search}%")
                        ->orWhere('MCode', 'LIKE', "%{$search}%");
                });
            }

            $sortBy = $request->get('sort_by', 'MName');
            $sortOrder = $request->get('sort_order', 'asc');
            $query->orderBy($sortBy, $sortOrder);

            $medicines = $query->get();

            return response()->json([
                'success' => true,
                'medicines' => $medicines,
                'count' => $medicines->count()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function featured()
    {
        try {
            $featuredMedicines = MedicineModel::where('MAvailability', 1)
                ->where('MStock', '>', 0)
                ->orderBy('MStock', 'desc')
                ->limit(8)
                ->get();

            return response()->json([
                'success' => true,
                'featured_medicines' => $featuredMedicines,
                'count' => $featuredMedicines->count()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching featured medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function statistics()
    {
        try {
            $totalMedicines = MedicineModel::count();
            $availableMedicines = MedicineModel::where('MAvailability', 1)
                ->where('MStock', '>', 0)
                ->count();
            $lowStockMedicines = MedicineModel::where('MAvailability', 1)
                ->where('MStock', '>', 0)
                ->where('MStock', '<=', 10)
                ->count();
            $outOfStockMedicines = MedicineModel::where('MStock', 0)
                ->orWhere('MAvailability', 0)
                ->count();

            $categories = MedicineModel::select('MCategory')
                ->selectRaw('COUNT(*) as count')
                ->selectRaw('SUM(MStock) as total_stock')
                ->groupBy('MCategory')
                ->orderBy('count', 'desc')
                ->get();

            $medicines = MedicineModel::all();
            $totalValue = 0;
            foreach ($medicines as $medicine) {
                $totalValue += $medicine->MPrice * $medicine->MStock;
            }

            return response()->json([
                'success' => true,
                'statistics' => [
                    'total_medicines' => $totalMedicines,
                    'available_medicines' => $availableMedicines,
                    'low_stock_medicines' => $lowStockMedicines,
                    'out_of_stock_medicines' => $outOfStockMedicines,
                    'total_value' => round($totalValue, 2),
                    'categories_distribution' => $categories
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function categories()
    {
        try {
            $categories = MedicineModel::select('MCategory')
                ->distinct()
                ->orderBy('MCategory')
                ->pluck('MCategory');

            return response()->json([
                'success' => true,
                'categories' => $categories
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching categories',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function byCategory($category)
    {
        try {
            $medicines = MedicineModel::where('MCategory', $category)
                ->where('MAvailability', 1)
                ->where('MStock', '>', 0)
                ->get();

            return response()->json([
                'success' => true,
                'medicines' => $medicines,
                'count' => $medicines->count()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching medicines by category',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function search(Request $request)
    {
        try {
            $searchTerm = $request->get('q', '');

            $medicines = MedicineModel::where(function ($query) use ($searchTerm) {
                $query->where('MName', 'LIKE', "%{$searchTerm}%")
                    ->orWhere('MCode', 'LIKE', "%{$searchTerm}%")
                    ->orWhere('MCategory', 'LIKE', "%{$searchTerm}%");
            })
                ->where('MAvailability', 1)
                ->where('MStock', '>', 0)
                ->limit(20)
                ->get();

            return response()->json([
                'success' => true,
                'medicines' => $medicines,
                'count' => $medicines->count()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error searching medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function show($code)
    {
        try {
            $medicine = MedicineModel::find($code);

            if (!$medicine) {
                return response()->json([
                    'success' => false,
                    'message' => 'Medicine not found'
                ], 404);
            }

            return response()->json([
                'success' => true,
                'medicine' => $medicine
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching medicine',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function adminIndex(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $query = MedicineModel::query();

            if ($request->has('category') && $request->category !== 'all') {
                $query->where('MCategory', $request->category);
            }

            if ($request->has('availability')) {
                if ($request->availability === 'available') {
                    $query->where('MAvailability', 1);
                } elseif ($request->availability === 'unavailable') {
                    $query->where('MAvailability', 0);
                }
            }

            if ($request->has('stock_level')) {
                if ($request->stock_level === 'low') {
                    $query->where('MStock', '<=', 15)->where('MStock', '>', 0);
                } elseif ($request->stock_level === 'out') {
                    $query->where('MStock', '<=', 0);
                } elseif ($request->stock_level === 'good') {
                    $query->where('MStock', '>', 15);
                }
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('MName', 'LIKE', "%{$search}%")
                        ->orWhere('MCode', 'LIKE', "%{$search}%")
                        ->orWhere('MCategory', 'LIKE', "%{$search}%");
                });
            }

            $sortBy = $request->get('sort_by', 'MName');
            $sortOrder = $request->get('sort_order', 'asc');
            $query->orderBy($sortBy, $sortOrder);

            $perPage = $request->get('per_page', 20);
            $medicines = $query->paginate($perPage);

            return response()->json([
                'success' => true,
                'message' => 'Medicines retrieved successfully',
                'data' => [
                    'medicines' => $medicines->items(),
                    'pagination' => [
                        'total' => $medicines->total(),
                        'per_page' => $medicines->perPage(),
                        'current_page' => $medicines->currentPage(),
                        'last_page' => $medicines->lastPage(),
                        'from' => $medicines->firstItem(),
                        'to' => $medicines->lastItem()
                    ]
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function lowStock()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $lowStockMedicines = MedicineModel::where('MStock', '<=', 15)
                ->orderBy('MStock', 'asc')
                ->get();

            return response()->json([
                'success' => true,
                'message' => 'Low stock medicines retrieved',
                'data' => [
                    'medicines' => $lowStockMedicines,
                    'count' => $lowStockMedicines->count()
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve low stock medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function outOfStock()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $outOfStockMedicines = MedicineModel::where('MStock', '<=', 0)
                ->orWhere('MAvailability', 0)
                ->get();

            return response()->json([
                'success' => true,
                'message' => 'Out of stock medicines retrieved',
                'data' => [
                    'medicines' => $outOfStockMedicines,
                    'count' => $outOfStockMedicines->count()
                ]
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve out of stock medicines',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function adminStats()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $stats = [
                'total_medicines' => MedicineModel::count(),
                'available_medicines' => MedicineModel::where('MAvailability', 1)->count(),
                'unavailable_medicines' => MedicineModel::where('MAvailability', 0)->count(),
                'low_stock_medicines' => MedicineModel::where('MStock', '<=', 15)
                    ->where('MStock', '>', 0)
                    ->count(),
                'out_of_stock_medicines' => MedicineModel::where('MStock', '<=', 0)->count(),
                'high_stock_medicines' => MedicineModel::where('MStock', '>', 50)->count(),
                'total_stock_value' => 0,
                'average_stock_level' => 0,
            ];

            $medicines = MedicineModel::all();
            $totalValue = 0;
            $totalStock = 0;

            foreach ($medicines as $medicine) {
                $totalValue += $medicine->MPrice * $medicine->MStock;
                $totalStock += $medicine->MStock;
            }

            $stats['total_stock_value'] = round($totalValue, 2);
            $stats['average_stock_level'] = $medicines->count() > 0 ?
                round($totalStock / $medicines->count(), 2) : 0;

            $categories = MedicineModel::select('MCategory')
                ->selectRaw('COUNT(*) as count')
                ->selectRaw('SUM(MStock) as total_stock')
                ->selectRaw('SUM(MPrice * MStock) as total_value')
                ->groupBy('MCategory')
                ->orderBy('total_value', 'desc')
                ->get();

            $stats['categories'] = $categories;

            $stockDistribution = [
                'critical' => MedicineModel::where('MStock', '<=', 5)->count(),
                'low' => MedicineModel::where('MStock', '>', 5)->where('MStock', '<=', 15)->count(),
                'medium' => MedicineModel::where('MStock', '>', 15)->where('MStock', '<=', 50)->count(),
                'high' => MedicineModel::where('MStock', '>', 50)->count(),
            ];

            $stats['stock_distribution'] = $stockDistribution;

            return response()->json([
                'success' => true,
                'message' => 'Medicine statistics retrieved successfully',
                'data' => $stats
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicine statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function store(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $request->validate([
                'MCode' => 'required|string|unique:medicine,MCode',
                'MName' => 'required|string|max:255',
                'MCategory' => 'required|string|max:100',
                'MPrice' => 'required|numeric|min:0',
                'MStock' => 'required|integer|min:0',
                'MAvailability' => 'required|boolean',
                'MStart_Validation' => 'nullable|date',
                'MEnd_Validation' => 'nullable|date|after_or_equal:MStart_Validation'
            ]);

            $medicine = MedicineModel::create($request->all());

            return response()->json([
                'success' => true,
                'message' => 'Medicine created successfully',
                'data' => $medicine
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create medicine',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function update(Request $request, $code)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $medicine = MedicineModel::find($code);

            if (!$medicine) {
                return response()->json([
                    'success' => false,
                    'message' => 'Medicine not found'
                ], 404);
            }

            $request->validate([
                'MName' => 'sometimes|required|string|max:255',
                'MCategory' => 'sometimes|required|string|max:100',
                'MPrice' => 'sometimes|required|numeric|min:0',
                'MStock' => 'sometimes|required|integer|min:0',
                'MAvailability' => 'sometimes|required|boolean',
                'MStart_Validation' => 'nullable|date',
                'MEnd_Validation' => 'nullable|date|after_or_equal:MStart_Validation'
            ]);

            $medicine->update($request->all());

            return response()->json([
                'success' => true,
                'message' => 'Medicine updated successfully',
                'data' => $medicine
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update medicine',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function updateStock(Request $request, $code)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $medicine = MedicineModel::find($code);

            if (!$medicine) {
                return response()->json([
                    'success' => false,
                    'message' => 'Medicine not found'
                ], 404);
            }

            $request->validate([
                'stock' => 'required|integer|min:0',
                'action' => 'required|in:add,set'
            ]);

            if ($request->action === 'add') {
                $medicine->MStock += $request->stock;
            } else {
                $medicine->MStock = $request->stock;
            }

            $medicine->MAvailability = $medicine->MStock > 0 ? 1 : 0;
            $medicine->save();

            return response()->json([
                'success' => true,
                'message' => 'Medicine stock updated successfully',
                'data' => $medicine
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update medicine stock',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function destroy($code)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $medicine = MedicineModel::find($code);

            if (!$medicine) {
                return response()->json([
                    'success' => false,
                    'message' => 'Medicine not found'
                ], 404);
            }

            $medicine->delete();

            return response()->json([
                'success' => true,
                'message' => 'Medicine deleted successfully'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete medicine',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
