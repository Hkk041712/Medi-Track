<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class reportsController extends Controller
{
    public function dashboardStats()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $totalUsers = DB::table('users')->count();
            $totalOrders = DB::table('orders')->count();
            $totalMedicines = DB::table('medicine')->count();

            $pendingOrders = DB::table('orders')->where('status', 'pending')->count();
            $completedOrders = DB::table('orders')->whereIn('status', ['completed', 'delivered'])->count();
            $todayOrders = DB::table('orders')->whereDate('created_at', today())->count();

            $revenue = DB::table('orders')
                ->whereIn('status', ['completed', 'delivered'])
                ->sum('total');

            $lowStockMedicines = DB::table('medicine')
                ->where('MStock', '<=', 15)
                ->where('MStock', '>', 0)
                ->count();

            $outOfStockMedicines = DB::table('medicine')
                ->where('MStock', '<=', 0)
                ->orWhere('MAvailability', 0)
                ->count();

            $averageOrderValue = $completedOrders > 0 ? $revenue / $completedOrders : 0;

            $inventoryValueResult = DB::table('medicine')
                ->select(DB::raw('SUM(MPrice * MStock) as total_value'))
                ->first();
            $inventoryValue = $inventoryValueResult->total_value ?? 0;

            $newUsers = DB::table('users')
                ->whereMonth('created_at', now()->month)
                ->whereYear('created_at', now()->year)
                ->count();

            $activeUsers = DB::table('users')
                ->whereExists(function ($query) {
                    $query->select(DB::raw(1))
                        ->from('orders')
                        ->whereColumn('orders.user_id', 'users.id')
                        ->where('orders.created_at', '>=', now()->subDays(30));
                })
                ->count();

            $currentMonthRevenue = DB::table('orders')
                ->whereIn('status', ['completed', 'delivered'])
                ->whereMonth('created_at', now()->month)
                ->whereYear('created_at', now()->year)
                ->sum('total');

            $lastMonthRevenue = DB::table('orders')
                ->whereIn('status', ['completed', 'delivered'])
                ->whereMonth('created_at', now()->subMonth()->month)
                ->whereYear('created_at', now()->subMonth()->year)
                ->sum('total');

            $revenueGrowth = $lastMonthRevenue > 0
                ? (($currentMonthRevenue - $lastMonthRevenue) / $lastMonthRevenue) * 100
                : 0;

            $currentMonthUsers = DB::table('users')
                ->whereMonth('created_at', now()->month)
                ->whereYear('created_at', now()->year)
                ->count();

            $lastMonthUsers = DB::table('users')
                ->whereMonth('created_at', now()->subMonth()->month)
                ->whereYear('created_at', now()->subMonth()->year)
                ->count();

            $userGrowth = $lastMonthUsers > 0
                ? (($currentMonthUsers - $lastMonthUsers) / $lastMonthUsers) * 100
                : 0;

            return response()->json([
                'success' => true,
                'data' => [
                    'total_revenue' => floatval($revenue),
                    'completed_orders' => $completedOrders,
                    'average_order_value' => floatval($averageOrderValue),
                    'revenue_growth' => floatval($revenueGrowth),
                    'total_medicines' => $totalMedicines,
                    'low_stock_items' => $lowStockMedicines,
                    'out_of_stock_items' => $outOfStockMedicines,
                    'inventory_value' => floatval($inventoryValue),
                    'new_users' => $newUsers,
                    'active_users' => $activeUsers,
                    'total_orders' => $totalOrders,
                    'user_growth' => floatval($userGrowth),
                    'pending_orders' => $pendingOrders,
                    'today_orders' => $todayOrders
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Reports Dashboard Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to load dashboard data.',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function monthlyReport()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $months = [];
            for ($i = 5; $i >= 0; $i--) {
                $date = now()->subMonths($i);
                $monthName = $date->format('M');
                $yearMonth = $date->format('Y-m');

                $revenue = DB::table('orders')
                    ->whereIn('status', ['completed', 'delivered'])
                    ->whereYear('created_at', $date->year)
                    ->whereMonth('created_at', $date->month)
                    ->sum('total');

                $orders = DB::table('orders')
                    ->whereYear('created_at', $date->year)
                    ->whereMonth('created_at', $date->month)
                    ->count();

                $newUsers = DB::table('users')
                    ->whereYear('created_at', $date->year)
                    ->whereMonth('created_at', $date->month)
                    ->count();

                $months[] = [
                    'month' => $monthName,
                    'revenue' => floatval($revenue),
                    'orders' => $orders,
                    'new_users' => $newUsers,
                    'year_month' => $yearMonth
                ];
            }

            return response()->json([
                'success' => true,
                'message' => 'Monthly revenue trends retrieved',
                'data' => [
                    'revenue_trends' => $months
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Monthly Report Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get monthly revenue trends',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function generateReport(Request $request)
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
                'type' => 'required|in:sales,inventory,user,custom',
                'format' => 'required|in:pdf,excel,csv',
                'date_range' => 'required|in:this_month,last_month,last_3_months,last_6_months,custom',
                'include_charts' => 'boolean',
                'include_details' => 'boolean',
                'export_summary' => 'boolean'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $dateRange = $this->getDateRange($request->date_range);

            $reportData = $this->generateReportData($request->type, $dateRange);

            $reportId = uniqid();
            $fileName = $request->type . '_report_' . date('Y-m-d_H-i-s') . '.' . $request->format;

            if (!DB::getSchemaBuilder()->hasTable('reports')) {
                $this->createReportsTable();
            }

            $reportId = DB::table('reports')->insertGetId([
                'name' => ucfirst($request->type) . ' Report - ' . date('F Y'),
                'type' => $request->type,
                'format' => $request->format,
                'date_range' => $request->date_range,
                'file_name' => $fileName,
                'generated_by' => $user->id,
                'generated_at' => now(),
                'data' => json_encode($reportData),
                'created_at' => now(),
                'updated_at' => now()
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Report generated successfully',
                'data' => [
                    'report_id' => $reportId,
                    'file_name' => $fileName,
                    'download_url' => '/api/admin/reports/download/' . $reportId,
                    'size' => '2.4 MB',
                    'generated_at' => now()->toDateTimeString(),
                    'report_data' => $reportData
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Generate Report Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate report',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function listReports(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            if (!DB::getSchemaBuilder()->hasTable('reports')) {
                return response()->json([
                    'success' => true,
                    'message' => 'Reports retrieved',
                    'data' => [
                        'reports' => []
                    ]
                ]);
            }

            $reports = DB::table('reports')
                ->select('id', 'name', 'type', 'format', 'date_range', 'file_name', 'generated_at', DB::raw('"2.4 MB" as size'))
                ->orderBy('generated_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'message' => 'Reports retrieved',
                'data' => [
                    'reports' => $reports
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('List Reports Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get reports',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function deleteReport($id)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            if (!DB::getSchemaBuilder()->hasTable('reports')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Report not found'
                ], 404);
            }

            $deleted = DB::table('reports')->where('id', $id)->delete();

            if ($deleted) {
                return response()->json([
                    'success' => true,
                    'message' => 'Report deleted successfully'
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Report not found'
            ], 404);
        } catch (\Exception $e) {
            Log::error('Delete Report Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete report',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function getDateRange($range)
    {
        switch ($range) {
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
                    'start' => now()->subMonths(3)->startOfMonth(),
                    'end' => now()->endOfMonth()
                ];
            case 'last_6_months':
                return [
                    'start' => now()->subMonths(6)->startOfMonth(),
                    'end' => now()->endOfMonth()
                ];
            default:
                return [
                    'start' => now()->startOfMonth(),
                    'end' => now()->endOfMonth()
                ];
        }
    }

    private function generateReportData($type, $dateRange)
    {
        $data = [];

        switch ($type) {
            case 'sales':
                $data = $this->getSalesReportData($dateRange);
                break;
            case 'inventory':
                $data = $this->getInventoryReportData($dateRange);
                break;
            case 'user':
                $data = $this->getUserReportData($dateRange);
                break;
            case 'custom':
                $data = $this->getCustomReportData($dateRange);
                break;
        }

        return $data;
    }

    private function getSalesReportData($dateRange)
    {
        $totalRevenue = DB::table('orders')
            ->whereIn('status', ['completed', 'delivered'])
            ->whereBetween('created_at', [$dateRange['start'], $dateRange['end']])
            ->sum('total');

        $totalOrders = DB::table('orders')
            ->whereBetween('created_at', [$dateRange['start'], $dateRange['end']])
            ->count();

        $completedOrders = DB::table('orders')
            ->whereIn('status', ['completed', 'delivered'])
            ->whereBetween('created_at', [$dateRange['start'], $dateRange['end']])
            ->count();

        $averageOrderValue = $totalOrders > 0 ? $totalRevenue / $totalOrders : 0;

        $topSellingMedicines = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->whereIn('orders.status', ['completed', 'delivered'])
            ->select('order_items.medicine_name', DB::raw('SUM(order_items.quantity) as total_quantity'), DB::raw('SUM(order_items.total) as total_revenue'))
            ->groupBy('order_items.medicine_name')
            ->orderBy('total_quantity', 'desc')
            ->limit(10)
            ->get();

        return [
            'total_revenue' => floatval($totalRevenue),
            'total_orders' => $totalOrders,
            'completed_orders' => $completedOrders,
            'average_order_value' => floatval($averageOrderValue),
            'top_selling_medicines' => $topSellingMedicines
        ];
    }

    private function getInventoryReportData($dateRange)
    {
        $totalMedicines = DB::table('medicine')->count();

        $lowStockItems = DB::table('medicine')
            ->where('MStock', '<=', 15)
            ->where('MStock', '>', 0)
            ->count();

        $outOfStockItems = DB::table('medicine')
            ->where('MStock', '<=', 0)
            ->count();

        $inventoryValue = DB::table('medicine')
            ->select(DB::raw('SUM(MPrice * MStock) as total_value'))
            ->first();
        $inventoryValue = $inventoryValue->total_value ?? 0;

        $medicinesByCategory = DB::table('medicine')
            ->select('MCategory', DB::raw('COUNT(*) as count'), DB::raw('SUM(MStock) as total_stock'))
            ->groupBy('MCategory')
            ->get();

        return [
            'total_medicines' => $totalMedicines,
            'low_stock_items' => $lowStockItems,
            'out_of_stock_items' => $outOfStockItems,
            'inventory_value' => floatval($inventoryValue),
            'medicines_by_category' => $medicinesByCategory
        ];
    }

    private function getUserReportData($dateRange)
    {
        $totalUsers = DB::table('users')->count();

        $newUsers = DB::table('users')
            ->whereBetween('created_at', [$dateRange['start'], $dateRange['end']])
            ->count();

        $activeUsers = DB::table('users')
            ->whereExists(function ($query) use ($dateRange) {
                $query->select(DB::raw(1))
                    ->from('orders')
                    ->whereColumn('orders.user_id', 'users.id')
                    ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']]);
            })
            ->count();

        $topCustomers = DB::table('users')
            ->join('orders', 'users.id', '=', 'orders.user_id')
            ->whereBetween('orders.created_at', [$dateRange['start'], $dateRange['end']])
            ->whereIn('orders.status', ['completed', 'delivered'])
            ->select('users.id', 'users.name', 'users.email', DB::raw('COUNT(orders.id) as order_count'), DB::raw('SUM(orders.total) as total_spent'))
            ->groupBy('users.id', 'users.name', 'users.email')
            ->orderBy('total_spent', 'desc')
            ->limit(10)
            ->get();

        return [
            'total_users' => $totalUsers,
            'new_users' => $newUsers,
            'active_users' => $activeUsers,
            'top_customers' => $topCustomers
        ];
    }

    private function getCustomReportData($dateRange)
    {
        $salesData = $this->getSalesReportData($dateRange);
        $inventoryData = $this->getInventoryReportData($dateRange);
        $userData = $this->getUserReportData($dateRange);

        return array_merge($salesData, $inventoryData, $userData);
    }

    private function createReportsTable()
    {
        DB::statement('
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL,
                format VARCHAR(10) NOT NULL,
                date_range VARCHAR(50) NOT NULL,
                file_name VARCHAR(255) NOT NULL,
                generated_by INTEGER,
                generated_at DATETIME,
                data TEXT,
                created_at DATETIME,
                updated_at DATETIME,
                FOREIGN KEY (generated_by) REFERENCES users(id)
            )
        ');
    }
}
