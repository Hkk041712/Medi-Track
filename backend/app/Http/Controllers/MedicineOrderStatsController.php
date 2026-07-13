<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class MedicineOrderStatsController extends Controller
{
    public function index(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $dateRange = $this->getDateRange($request->get('period', 'this_month'));

            $stats = [
                'summary' => $this->getSummaryStats($dateRange),
                'top_selling_medicines' => $this->getTopSellingMedicines($dateRange, $request->get('limit', 10)),
                'medicine_categories' => $this->getCategoryStats($dateRange),
                'monthly_trends' => $this->getMonthlyTrends(),
                'stock_status' => $this->getStockStatus(),
                'revenue_by_medicine' => $this->getRevenueByMedicine($dateRange, $request->get('limit', 10)),
                'order_frequency' => $this->getOrderFrequency($dateRange),
                'price_distribution' => $this->getPriceDistribution(),
            ];

            return response()->json([
                'success' => true,
                'message' => 'Medicine order statistics retrieved successfully',
                'data' => $stats
            ]);
        } catch (\Exception $e) {
            Log::error('Medicine Order Stats Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve medicine order statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function getSummaryStats($dateRange)
    {
        $totalMedicinesOrdered = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->sum('order_items.quantity');

        $uniqueMedicinesOrdered = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->distinct('order_items.medicine_code')
            ->count('order_items.medicine_code');

        $totalRevenue = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->whereIn('orders.status', ['completed', 'delivered'])
            ->sum('order_items.total');

        $totalOrders = DB::table('orders')
            ->whereBetween('created_at', [$dateRange['start'], $dateRange['end']])
            ->count();

        $averageOrderValue = $totalOrders > 0 ? $totalRevenue / $totalOrders : 0;

        $popularCategory = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('medicine', 'order_items.medicine_code', '=', 'medicine.MCode')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->select('medicine.MCategory', DB::raw('COUNT(*) as order_count'))
            ->groupBy('medicine.MCategory')
            ->orderBy('order_count', 'desc')
            ->first();

        return [
            'total_medicines_ordered' => (int) $totalMedicinesOrdered,
            'unique_medicines_ordered' => (int) $uniqueMedicinesOrdered,
            'total_revenue' => round((float) $totalRevenue, 2),
            'average_order_value' => round((float) $averageOrderValue, 2),
            'total_orders' => (int) $totalOrders,
            'popular_category' => $popularCategory ? $popularCategory->MCategory : 'N/A',
            'period' => [
                'start' => $dateRange['start']->format('Y-m-d'),
                'end' => $dateRange['end']->format('Y-m-d')
            ]
        ];
    }

    private function getTopSellingMedicines($dateRange, $limit = 10)
    {
        return DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('medicine', 'order_items.medicine_code', '=', 'medicine.MCode')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->select(
                'order_items.medicine_code',
                'order_items.medicine_name',
                'medicine.MCategory',
                'medicine.MPrice',
                'medicine.MStock as current_stock',
                DB::raw('SUM(order_items.quantity) as total_quantity'),
                DB::raw('SUM(order_items.total) as total_revenue'),
                DB::raw('COUNT(DISTINCT orders.id) as order_count')
            )
            ->groupBy(
                'order_items.medicine_code',
                'order_items.medicine_name',
                'medicine.MCategory',
                'medicine.MPrice',
                'medicine.MStock'
            )
            ->orderBy('total_quantity', 'desc')
            ->limit($limit)
            ->get()
            ->map(function ($item) {
                return [
                    'code' => $item->medicine_code,
                    'name' => $item->medicine_name,
                    'category' => $item->MCategory,
                    'price' => (float) $item->MPrice,
                    'current_stock' => (int) $item->current_stock,
                    'total_quantity_sold' => (int) $item->total_quantity,
                    'total_revenue' => round((float) $item->total_revenue, 2),
                    'order_count' => (int) $item->order_count,
                    'stock_status' => $this->getStockStatusLabel($item->current_stock)
                ];
            });
    }

    private function getCategoryStats($dateRange)
    {
        $categories = DB::table('medicine')
            ->select('MCategory', DB::raw('COUNT(*) as total_medicines'))
            ->groupBy('MCategory')
            ->get()
            ->map(function ($category) use ($dateRange) {
                $sales = DB::table('order_items')
                    ->join('orders', 'order_items.order_id', '=', 'orders.id')
                    ->join('medicine', 'order_items.medicine_code', '=', 'medicine.MCode')
                    ->where('medicine.MCategory', $category->MCategory)
                    ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
                    ->select(
                        DB::raw('SUM(order_items.quantity) as total_quantity'),
                        DB::raw('SUM(order_items.total) as total_revenue')
                    )
                    ->first();

                return [
                    'name' => $category->MCategory,
                    'total_medicines' => (int) $category->total_medicines,
                    'total_quantity_sold' => (int) ($sales->total_quantity ?? 0),
                    'total_revenue' => round((float) ($sales->total_revenue ?? 0), 2),
                    'percentage' => 0
                ];
            });

        $totalRevenue = $categories->sum('total_revenue');
        if ($totalRevenue > 0) {
            $categories = $categories->map(function ($category) use ($totalRevenue) {
                $category['percentage'] = round(($category['total_revenue'] / $totalRevenue) * 100, 1);
                return $category;
            });
        }

        return $categories->sortByDesc('total_revenue')->values();
    }

    private function getMonthlyTrends()
    {
        $months = [];
        for ($i = 11; $i >= 0; $i--) {
            $date = now()->subMonths($i);
            $monthName = $date->format('M Y');

            $sales = DB::table('order_items')
                ->join('orders', 'order_items.order_id', '=', 'orders.id')
                ->whereYear('orders.created_at', $date->year)
                ->whereMonth('orders.created_at', $date->month)
                ->whereIn('orders.status', ['completed', 'delivered'])
                ->select(
                    DB::raw('SUM(order_items.quantity) as total_quantity'),
                    DB::raw('SUM(order_items.total) as total_revenue'),
                    DB::raw('COUNT(DISTINCT orders.id) as order_count'),
                    DB::raw('COUNT(DISTINCT order_items.medicine_code) as unique_medicines')
                )
                ->first();

            $months[] = [
                'month' => $monthName,
                'year' => $date->year,
                'month_num' => $date->month,
                'total_quantity' => (int) ($sales->total_quantity ?? 0),
                'total_revenue' => round((float) ($sales->total_revenue ?? 0), 2),
                'order_count' => (int) ($sales->order_count ?? 0),
                'unique_medicines' => (int) ($sales->unique_medicines ?? 0)
            ];
        }

        return $months;
    }

    private function getStockStatus()
    {
        $totalMedicines = DB::table('medicine')->count();

        $inStock = DB::table('medicine')
            ->where('MStock', '>', 0)
            ->where('MAvailability', 1)
            ->count();

        $lowStock = DB::table('medicine')
            ->where('MStock', '<=', 15)
            ->where('MStock', '>', 0)
            ->where('MAvailability', 1)
            ->count();

        $outOfStock = DB::table('medicine')
            ->where('MStock', '<=', 0)
            ->orWhere('MAvailability', 0)
            ->count();

        $expiringSoon = DB::table('medicine')
            ->where('MEnd_Validation', '<=', now()->addMonths(3))
            ->where('MEnd_Validation', '>=', now())
            ->count();

        $expired = DB::table('medicine')
            ->where('MEnd_Validation', '<', now())
            ->count();

        return [
            'total_medicines' => $totalMedicines,
            'in_stock' => $inStock,
            'low_stock' => $lowStock,
            'out_of_stock' => $outOfStock,
            'expiring_soon' => $expiringSoon,
            'expired' => $expired,
            'in_stock_percentage' => $totalMedicines > 0 ? round(($inStock / $totalMedicines) * 100, 1) : 0,
            'low_stock_percentage' => $totalMedicines > 0 ? round(($lowStock / $totalMedicines) * 100, 1) : 0,
            'out_of_stock_percentage' => $totalMedicines > 0 ? round(($outOfStock / $totalMedicines) * 100, 1) : 0
        ];
    }

    private function getRevenueByMedicine($dateRange, $limit = 10)
    {
        return DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->whereIn('orders.status', ['completed', 'delivered'])
            ->select(
                'order_items.medicine_name',
                DB::raw('SUM(order_items.total) as revenue')
            )
            ->groupBy('order_items.medicine_name')
            ->orderBy('revenue', 'desc')
            ->limit($limit)
            ->get()
            ->map(function ($item) {
                return [
                    'name' => $item->medicine_name,
                    'revenue' => round((float) $item->revenue, 2)
                ];
            });
    }

    private function getOrderFrequency($dateRange)
    {
        $medicines = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->select(
                'order_items.medicine_code',
                'order_items.medicine_name',
                DB::raw('COUNT(DISTINCT orders.id) as order_count')
            )
            ->groupBy('order_items.medicine_code', 'order_items.medicine_name')
            ->orderBy('order_count', 'desc')
            ->limit(10)
            ->get();

        $frequencyRanges = [
            '1-5 orders' => 0,
            '6-10 orders' => 0,
            '11-20 orders' => 0,
            '21-50 orders' => 0,
            '50+ orders' => 0
        ];

        foreach ($medicines as $medicine) {
            if ($medicine->order_count <= 5) {
                $frequencyRanges['1-5 orders']++;
            } elseif ($medicine->order_count <= 10) {
                $frequencyRanges['6-10 orders']++;
            } elseif ($medicine->order_count <= 20) {
                $frequencyRanges['11-20 orders']++;
            } elseif ($medicine->order_count <= 50) {
                $frequencyRanges['21-50 orders']++;
            } else {
                $frequencyRanges['50+ orders']++;
            }
        }

        return [
            'top_by_frequency' => $medicines,
            'frequency_distribution' => $frequencyRanges
        ];
    }

    private function getPriceDistribution()
    {
        $priceRanges = [
            '0-50' => 0,
            '51-100' => 0,
            '101-200' => 0,
            '201-500' => 0,
            '500+' => 0
        ];

        $medicines = DB::table('medicine')->get();

        foreach ($medicines as $medicine) {
            $price = $medicine->MPrice;
            if ($price <= 50) {
                $priceRanges['0-50']++;
            } elseif ($price <= 100) {
                $priceRanges['51-100']++;
            } elseif ($price <= 200) {
                $priceRanges['101-200']++;
            } elseif ($price <= 500) {
                $priceRanges['201-500']++;
            } else {
                $priceRanges['500+']++;
            }
        }

        return [
            'price_ranges' => $priceRanges,
            'average_price' => round($medicines->avg('MPrice') ?? 0, 2),
            'min_price' => round($medicines->min('MPrice') ?? 0, 2),
            'max_price' => round($medicines->max('MPrice') ?? 0, 2)
        ];
    }

    public function export(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'format' => 'required|in:csv,excel,pdf',
                'period' => 'required|in:this_month,last_month,last_3_months,last_6_months,this_year,all'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $dateRange = $this->getDateRange($request->period);
            $stats = $this->getExportData($dateRange);

            $filename = 'medicine_order_stats_' . date('Y-m-d') . '.' . $request->format;

            return response()->json([
                'success' => true,
                'message' => 'Export data generated successfully',
                'data' => [
                    'filename' => $filename,
                    'format' => $request->format,
                    'period' => $request->period,
                    'generated_at' => now()->toDateTimeString(),
                    'stats' => $stats
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Export Medicine Stats Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to export data',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function getExportData($dateRange)
    {
        return [
            'summary' => $this->getSummaryStats($dateRange),
            'top_selling_medicines' => $this->getTopSellingMedicines($dateRange, 50),
            'category_stats' => $this->getCategoryStats($dateRange),
            'monthly_trends' => $this->getMonthlyTrends(),
            'stock_status' => $this->getStockStatus(),
            'generated_at' => now()->toDateTimeString()
        ];
    }

    private function getDateRange($period)
    {
        switch ($period) {
            case 'today':
                return [
                    'start' => now()->startOfDay(),
                    'end' => now()->endOfDay()
                ];
            case 'yesterday':
                return [
                    'start' => now()->subDay()->startOfDay(),
                    'end' => now()->subDay()->endOfDay()
                ];
            case 'this_week':
                return [
                    'start' => now()->startOfWeek(),
                    'end' => now()->endOfWeek()
                ];
            case 'last_week':
                return [
                    'start' => now()->subWeek()->startOfWeek(),
                    'end' => now()->subWeek()->endOfWeek()
                ];
            case 'this_month':
                return [
                    'start' => now()->startOfMonth(),
                    'end' => now()->endOfMonth()
                ];
            case 'last_month':
                return [
                    'start' => now()->subMonth()->startOfMonth(),
                    'end' => now()->subMonth()->endOfMonth()
                ];
            case 'last_3_months':
                return [
                    'start' => now()->subMonths(3)->startOfDay(),
                    'end' => now()->endOfDay()
                ];
            case 'last_6_months':
                return [
                    'start' => now()->subMonths(6)->startOfDay(),
                    'end' => now()->endOfDay()
                ];
            case 'this_year':
                return [
                    'start' => now()->startOfYear(),
                    'end' => now()->endOfDay()
                ];
            case 'all':
                return [
                    'start' => now()->subYears(10)->startOfDay(),
                    'end' => now()->endOfDay()
                ];
            default:
                return [
                    'start' => now()->startOfMonth(),
                    'end' => now()->endOfMonth()
                ];
        }
    }

    private function getStockStatusLabel($stock)
    {
        if ($stock <= 0) {
            return 'Out of Stock';
        } elseif ($stock <= 15) {
            return 'Low Stock';
        } elseif ($stock <= 50) {
            return 'Medium Stock';
        } else {
            return 'High Stock';
        }
    }
}
