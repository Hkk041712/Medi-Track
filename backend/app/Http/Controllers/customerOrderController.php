<?php

namespace App\Http\Controllers;

use App\Models\customerOrdersModel as Order;
use App\Models\MedicineModel;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class customerOrderController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $query = Order::with('items')
            ->where('user_id', $user->id);

        if ($request->has('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        $orders = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'message' => 'Orders retrieved successfully',
            'orders' => $orders,
            'count' => $orders->count()
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'items' => 'required|array|min:1',
            'items.*.medicine_code' => 'required|string|exists:medicine,MCode',
            'items.*.quantity' => 'required|integer|min:1',
            'shipping_address' => 'nullable|string'
        ]);

        try {
            DB::beginTransaction();

            $user = Auth::user();

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not authenticated'
                ], 401);
            }

            $subtotal = 0;
            $orderItems = [];

            foreach ($request->items as $item) {
                $medicine = MedicineModel::where('MCode', $item['medicine_code'])->first();

                if (!$medicine) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'message' => "Medicine {$item['medicine_code']} not found"
                    ], 404);
                }

                if (!$medicine->MAvailability || $medicine->MStock < $item['quantity']) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'message' => "{$medicine->MName} is not available in requested quantity"
                    ], 400);
                }

                $itemTotal = $medicine->MPrice * $item['quantity'];
                $subtotal += $itemTotal;

                $orderItems[] = [
                    'medicine' => $medicine,
                    'quantity' => $item['quantity'],
                    'total' => $itemTotal
                ];
            }

            $shipping = 5.00;
            $tax = 0.00;
            $total = $subtotal + $shipping + $tax;

            $orderNumber = Order::generateOrderNumber();

            $order = Order::create([
                'user_id' => $user->id,
                'order_number' => $orderNumber,
                'subtotal' => $subtotal,
                'shipping' => $shipping,
                'tax' => $tax,
                'total' => $total,
                'status' => 'pending',
                'shipping_address' => $request->shipping_address ?: 'Randomly Generated Street Address, Apt 123'
            ]);

            foreach ($orderItems as $itemData) {
                \App\Models\OrderItem::create([
                    'order_id' => $order->id,
                    'medicine_code' => $itemData['medicine']->MCode,
                    'medicine_name' => $itemData['medicine']->MName,
                    'price' => $itemData['medicine']->MPrice,
                    'quantity' => $itemData['quantity'],
                    'total' => $itemData['total']
                ]);

                $medicine = $itemData['medicine'];
                $medicine->MStock -= $itemData['quantity'];

                if ($medicine->MStock <= 0) {
                    $medicine->MAvailability = 0;
                }

                $medicine->save();
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Order created successfully',
                'order_number' => $orderNumber,
                'order_id' => $order->id,
                'total' => $total,
                'order' => $order->load('items')
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Order creation error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Error creating order',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function show($id)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $order = Order::with('items')
            ->where('user_id', $user->id)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found'
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Order retrieved successfully',
            'order' => $order
        ]);
    }

    public function cancel($id)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $order = Order::where('user_id', $user->id)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found'
            ], 404);
        }

        if (!in_array($order->status, ['pending', 'processing'])) {
            return response()->json([
                'success' => false,
                'message' => 'Order cannot be cancelled at this stage'
            ], 400);
        }

        try {
            DB::beginTransaction();

            foreach ($order->items as $item) {
                $medicine = MedicineModel::where('MCode', $item->medicine_code)->first();
                if ($medicine) {
                    $medicine->MStock += $item->quantity;
                    $medicine->MAvailability = 1;
                    $medicine->save();
                }
            }

            $order->status = 'cancelled';
            $order->save();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Order cancelled successfully',
                'order' => $order
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Error cancelling order',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function track($id)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $order = Order::where('user_id', $user->id)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found'
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Tracking information retrieved',
            'order' => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'status_text' => $order->status_text,
                'created_at' => $order->created_at,
                'shipping_address' => $order->shipping_address,
                'estimated_delivery' => $this->calculateEstimatedDelivery($order->created_at)
            ]
        ]);
    }

    public function statistics()
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $totalOrders = Order::where('user_id', $user->id)->count();
        $pendingOrders = Order::where('user_id', $user->id)
            ->where('status', 'pending')
            ->count();
        $processingOrders = Order::where('user_id', $user->id)
            ->where('status', 'processing')
            ->count();
        $completedOrders = Order::where('user_id', $user->id)
            ->where('status', 'completed')
            ->count();
        $totalSpent = Order::where('user_id', $user->id)
            ->where('status', '!=', 'cancelled')
            ->sum('total');

        return response()->json([
            'success' => true,
            'message' => 'Order statistics retrieved',
            'statistics' => [
                'total_orders' => $totalOrders,
                'pending_orders' => $pendingOrders,
                'processing_orders' => $processingOrders,
                'completed_orders' => $completedOrders,
                'total_spent' => (float) $totalSpent,
            ]
        ]);
    }

    public function recent()
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $orders = Order::with(['user:id,name'])
            ->where('user_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $formattedOrders = $orders->map(function ($order) {
            return [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'customer_name' => $order->user->name ?? 'N/A',
                'total' => (float) $order->total,
                'status' => $order->status_text,
                'raw_status' => $order->status,
                'date' => $order->created_at->format('Y-m-d')
            ];
        });

        return response()->json([
            'success' => true,
            'orders' => $formattedOrders,
            'count' => $formattedOrders->count()
        ]);
    }

    public function dashboardStats()
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $orderCount = Order::where('user_id', $user->id)->count();
        $activeOrders = Order::where('user_id', $user->id)
            ->whereIn('status', ['pending', 'processing'])
            ->count();

        $medicineCount = MedicineModel::where('MAvailability', 1)
            ->where('MStock', '>', 0)
            ->count();

        return response()->json([
            'success' => true,
            'stats' => [
                'order_count' => $orderCount,
                'active_orders' => $activeOrders,
                'medicine_count' => $medicineCount
            ]
        ]);
    }

    private function calculateEstimatedDelivery($orderDate)
    {
        $deliveryDate = clone $orderDate;
        $deliveryDate->addDays(5);

        return $deliveryDate->format('Y-m-d');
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

            $query = Order::with(['user:id,name,email', 'items']);

            if ($request->has('status') && $request->status !== 'all') {
                $query->where('status', $request->status);
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('order_number', 'LIKE', "%{$search}%")
                        ->orWhereHas('user', function ($userQuery) use ($search) {
                            $userQuery->where('name', 'LIKE', "%{$search}%")
                                ->orWhere('email', 'LIKE', "%{$search}%");
                        });
                });
            }

            if ($request->has('date_from')) {
                $query->whereDate('created_at', '>=', $request->date_from);
            }
            if ($request->has('date_to')) {
                $query->whereDate('created_at', '<=', $request->date_to);
            }

            $sortBy = $request->get('sort_by', 'created_at');
            $sortOrder = $request->get('sort_order', 'desc');
            $query->orderBy($sortBy, $sortOrder);

            $perPage = $request->get('per_page', 20);
            $orders = $query->paginate($perPage);

            return response()->json([
                'success' => true,
                'message' => 'Orders retrieved successfully',
                'data' => [
                    'orders' => $orders->items(),
                    'pagination' => [
                        'total' => $orders->total(),
                        'per_page' => $orders->perPage(),
                        'current_page' => $orders->currentPage(),
                        'last_page' => $orders->lastPage(),
                        'from' => $orders->firstItem(),
                        'to' => $orders->lastItem()
                    ]
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Admin orders error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve orders',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function adminStatistics()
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
                'total_orders' => Order::count(),
                'pending_orders' => Order::where('status', 'pending')->count(),
                'processing_orders' => Order::where('status', 'processing')->count(),
                'completed_orders' => Order::where('status', 'completed')->count(),
                'delivered_orders' => Order::where('status', 'delivered')->count(),
                'cancelled_orders' => Order::where('status', 'cancelled')->count(),
                'today_orders' => Order::whereDate('created_at', today())->count(),
                'total_revenue' => (float) Order::whereIn('status', ['completed', 'delivered'])->sum('total'),
                'today_revenue' => (float) Order::whereIn('status', ['completed', 'delivered'])
                    ->whereDate('created_at', today())
                    ->sum('total'),
            ];

            $revenueByMonth = [];
            for ($i = 5; $i >= 0; $i--) {
                $date = now()->subMonths($i);
                $monthName = $date->format('M');

                $revenue = Order::whereIn('status', ['completed', 'delivered'])
                    ->whereYear('created_at', $date->year)
                    ->whereMonth('created_at', $date->month)
                    ->sum('total');

                $revenueByMonth[] = [
                    'month' => $monthName,
                    'revenue' => (float) $revenue,
                    'orders' => Order::whereYear('created_at', $date->year)
                        ->whereMonth('created_at', $date->month)
                        ->count()
                ];
            }

            $stats['revenue_by_month'] = $revenueByMonth;

            $ordersByStatus = DB::table('orders')
                ->select('status', DB::raw('COUNT(*) as count'))
                ->groupBy('status')
                ->get();

            $stats['orders_by_status'] = $ordersByStatus;

            return response()->json([
                'success' => true,
                'message' => 'Order statistics retrieved successfully',
                'data' => $stats
            ]);
        } catch (\Exception $e) {
            Log::error('Admin statistics error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve order statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function todayOrders()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $orders = Order::with(['user:id,name,email'])
                ->whereDate('created_at', today())
                ->orderBy('created_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'message' => "Today's orders retrieved",
                'data' => [
                    'orders' => $orders,
                    'count' => $orders->count(),
                    'total_revenue' => (float) $orders->whereIn('status', ['completed', 'delivered'])->sum('total')
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Today orders error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve today\'s orders',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function adminShow($id)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $order = Order::with(['user', 'items'])->find($id);

            if (!$order) {
                return response()->json([
                    'success' => false,
                    'message' => 'Order not found'
                ], 404);
            }

            return response()->json([
                'success' => true,
                'message' => 'Order retrieved successfully',
                'data' => $order
            ]);
        } catch (\Exception $e) {
            Log::error('Admin show order error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve order',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function updateStatus(Request $request, $id)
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
                'status' => 'required|in:pending,processing,completed,delivered,cancelled'
            ]);

            $order = Order::find($id);

            if (!$order) {
                return response()->json([
                    'success' => false,
                    'message' => 'Order not found'
                ], 404);
            }

            $order->status = $request->status;
            $order->save();

            return response()->json([
                'success' => true,
                'message' => 'Order status updated successfully',
                'data' => $order
            ]);
        } catch (\Exception $e) {
            Log::error('Update order status error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update order status',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
