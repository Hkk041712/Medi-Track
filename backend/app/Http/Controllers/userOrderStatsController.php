<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\customerOrdersModel as Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class userOrderStatsController extends Controller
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

            $query = User::query();

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'LIKE', "%{$search}%")
                        ->orWhere('email', 'LIKE', "%{$search}%");
                });
            }

            if ($request->has('role') && $request->role !== 'all') {
                $query->where('role', $request->role);
            }

            if ($request->has('registered_from')) {
                $query->whereDate('created_at', '>=', $request->registered_from);
            }
            if ($request->has('registered_to')) {
                $query->whereDate('created_at', '<=', $request->registered_to);
            }

            $users = $query->withCount([
                'orders as total_orders',
                'orders as pending_orders' => function ($q) {
                    $q->where('status', 'pending');
                },
                'orders as processing_orders' => function ($q) {
                    $q->where('status', 'processing');
                },
                'orders as completed_orders' => function ($q) {
                    $q->whereIn('status', ['completed', 'delivered']);
                },
                'orders as cancelled_orders' => function ($q) {
                    $q->where('status', 'cancelled');
                }
            ])
                ->withSum(['orders as total_spent' => function ($q) {
                    $q->whereIn('status', ['completed', 'delivered']);
                }], 'total')
                ->orderBy($request->get('sort_by', 'created_at'), $request->get('sort_order', 'desc'))
                ->paginate($request->get('per_page', 15));

            $userData = collect($users->items())->map(function ($user) {
                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_name' => $user->role_name,
                    'registered_at' => $user->created_at,
                    'order_stats' => [
                        'total_orders' => (int) $user->total_orders,
                        'pending_orders' => (int) $user->pending_orders,
                        'processing_orders' => (int) $user->processing_orders,
                        'completed_orders' => (int) $user->completed_orders,
                        'cancelled_orders' => (int) $user->cancelled_orders,
                        'total_spent' => round((float) ($user->total_spent ?? 0), 2)
                    ],
                    'last_order' => $this->getLastOrderDate($user->id)
                ];
            });

            return response()->json([
                'success' => true,
                'message' => 'User order statistics retrieved successfully',
                'data' => [
                    'users' => $userData,
                    'pagination' => [
                        'total' => $users->total(),
                        'per_page' => $users->perPage(),
                        'current_page' => $users->currentPage(),
                        'last_page' => $users->lastPage(),
                        'from' => $users->firstItem(),
                        'to' => $users->lastItem()
                    ]
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('User Order Stats Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve user order statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function show($userId)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $targetUser = User::find($userId);

            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found'
                ], 404);
            }

            $orders = Order::with(['items'])
                ->where('user_id', $userId)
                ->orderBy('created_at', 'desc')
                ->get()
                ->map(function ($order) {
                    return [
                        'id' => $order->id,
                        'order_number' => $order->order_number,
                        'status' => $order->status,
                        'status_text' => $order->status_text,
                        'subtotal' => (float) $order->subtotal,
                        'shipping' => (float) $order->shipping,
                        'tax' => (float) $order->tax,
                        'total' => (float) $order->total,
                        'created_at' => $order->created_at,
                        'items_count' => $order->items->count(),
                        'items' => $order->items->map(function ($item) {
                            return [
                                'medicine_code' => $item->medicine_code,
                                'medicine_name' => $item->medicine_name,
                                'price' => (float) $item->price,
                                'quantity' => (int) $item->quantity,
                                'total' => (float) $item->total
                            ];
                        })
                    ];
                });

            $summary = [
                'total_orders' => $orders->count(),
                'total_spent' => round($orders->whereIn('status', ['completed', 'delivered'])->sum('total'), 2),
                'average_order_value' => $orders->whereIn('status', ['completed', 'delivered'])->count() > 0
                    ? round($orders->whereIn('status', ['completed', 'delivered'])->avg('total'), 2)
                    : 0,
                'most_ordered_medicine' => $this->getMostOrderedMedicine($userId),
                'first_order_date' => $orders->last() ? $orders->last()['created_at'] : null,
                'last_order_date' => $orders->first() ? $orders->first()['created_at'] : null,
                'status_breakdown' => [
                    'pending' => $orders->where('status', 'pending')->count(),
                    'processing' => $orders->where('status', 'processing')->count(),
                    'completed' => $orders->whereIn('status', ['completed', 'delivered'])->count(),
                    'cancelled' => $orders->where('status', 'cancelled')->count()
                ]
            ];

            return response()->json([
                'success' => true,
                'message' => 'User order details retrieved successfully',
                'data' => [
                    'user' => [
                        'id' => $targetUser->id,
                        'name' => $targetUser->name,
                        'email' => $targetUser->email,
                        'role' => $targetUser->role,
                        'role_name' => $targetUser->role_name,
                        'registered_at' => $targetUser->created_at
                    ],
                    'summary' => $summary,
                    'orders' => $orders
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('User Order Details Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve user order details',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function summary()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $totalUsers = User::count();
            $usersWithOrders = User::has('orders')->count();
            $usersWithoutOrders = User::doesntHave('orders')->count();

            $totalCustomers = User::where('role', '0')->count();
            $customersWithOrders = User::where('role', '0')->has('orders')->count();

            $totalOrders = Order::count();
            $totalRevenue = Order::whereIn('status', ['completed', 'delivered'])->sum('total');

            $avgOrdersPerUser = $usersWithOrders > 0 ? round($totalOrders / $usersWithOrders, 1) : 0;

            $topCustomers = User::where('role', '0')
                ->withSum(['orders as total_spent' => function ($q) {
                    $q->whereIn('status', ['completed', 'delivered']);
                }], 'total')
                ->withCount('orders as order_count')
                ->having('total_spent', '>', 0)
                ->orderBy('total_spent', 'desc')
                ->limit(5)
                ->get(['id', 'name', 'email'])
                ->map(function ($user) {
                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'total_spent' => round((float) $user->total_spent, 2),
                        'order_count' => (int) $user->order_count
                    ];
                });

            $monthlyActiveUsers = User::whereHas('orders', function ($q) {
                $q->where('created_at', '>=', now()->subDays(30));
            })->count();

            return response()->json([
                'success' => true,
                'message' => 'User order summary retrieved successfully',
                'data' => [
                    'user_stats' => [
                        'total_users' => $totalUsers,
                        'total_customers' => $totalCustomers,
                        'users_with_orders' => $usersWithOrders,
                        'users_without_orders' => $usersWithoutOrders,
                        'customers_with_orders' => $customersWithOrders,
                        'monthly_active_users' => $monthlyActiveUsers,
                        'conversion_rate' => $totalUsers > 0
                            ? round(($usersWithOrders / $totalUsers) * 100, 1)
                            : 0,
                        'customer_conversion_rate' => $totalCustomers > 0
                            ? round(($customersWithOrders / $totalCustomers) * 100, 1)
                            : 0
                    ],
                    'order_stats' => [
                        'total_orders' => $totalOrders,
                        'total_revenue' => round($totalRevenue, 2),
                        'avg_orders_per_user' => $avgOrdersPerUser,
                        'avg_order_value' => $totalOrders > 0
                            ? round($totalRevenue / $totalOrders, 2)
                            : 0
                    ],
                    'top_customers' => $topCustomers
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('User Order Summary Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve user order summary',
                'error' => $e->getMessage()
            ], 500);
        }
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
                'type' => 'required|in:all,summary,detailed'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $filename = 'user_order_stats_' . date('Y-m-d') . '.' . $request->format;

            if ($request->type === 'summary') {
                $data = $this->getExportSummary();
            } elseif ($request->type === 'detailed') {
                $data = $this->getExportDetailed();
            } else {
                $data = $this->getExportAll();
            }

            return response()->json([
                'success' => true,
                'message' => 'Export data generated successfully',
                'data' => [
                    'filename' => $filename,
                    'format' => $request->format,
                    'generated_at' => now()->toDateTimeString(),
                    'stats' => $data
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Export User Order Stats Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to export data',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function getLastOrderDate($userId)
    {
        $lastOrder = Order::where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->first();

        return $lastOrder ? $lastOrder->created_at : null;
    }

    private function getMostOrderedMedicine($userId)
    {
        $result = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->where('orders.user_id', $userId)
            ->select(
                'order_items.medicine_name',
                DB::raw('SUM(order_items.quantity) as total_quantity')
            )
            ->groupBy('order_items.medicine_name')
            ->orderBy('total_quantity', 'desc')
            ->first();

        return $result ? [
            'name' => $result->medicine_name,
            'quantity' => (int) $result->total_quantity
        ] : null;
    }

    private function getExportSummary()
    {
        return $this->summary()->original['data'];
    }

    private function getExportDetailed()
    {
        $users = User::withCount([
            'orders as total_orders',
            'orders as completed_orders' => function ($q) {
                $q->whereIn('status', ['completed', 'delivered']);
            }
        ])
            ->withSum(['orders as total_spent' => function ($q) {
                $q->whereIn('status', ['completed', 'delivered']);
            }], 'total')
            ->orderBy('total_spent', 'desc')
            ->get()
            ->map(function ($user) {
                return [
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role_name,
                    'registered_date' => $user->created_at ? $user->created_at->format('Y-m-d') : 'N/A',
                    'total_orders' => (int) $user->total_orders,
                    'completed_orders' => (int) $user->completed_orders,
                    'total_spent' => round((float) ($user->total_spent ?? 0), 2),
                    'last_order' => $this->getLastOrderDate($user->id)
                ];
            });

        return [
            'users' => $users,
            'generated_at' => now()->toDateTimeString()
        ];
    }

    private function getExportAll()
    {
        return [
            'summary' => $this->getExportSummary(),
            'detailed' => $this->getExportDetailed()
        ];
    }
}
