<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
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

            if ($request->has('search') && !empty($request->search)) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'LIKE', "%{$search}%")
                        ->orWhere('email', 'LIKE', "%{$search}%");
                });
            }

            if ($request->has('role') && $request->role !== 'all' && !empty($request->role)) {
                $query->where('role', $request->role);
            }

            $users = $query->orderBy('created_at', 'desc')->get();

            $userData = $users->map(function ($user) {
                $createdAt = null;
                if ($user->created_at) {
                    if (is_object($user->created_at) && method_exists($user->created_at, 'format')) {
                        $createdAt = $user->created_at->format('Y-m-d H:i:s');
                    } else if (is_string($user->created_at)) {
                        $createdAt = $user->created_at;
                    }
                }

                $emailVerifiedAt = null;
                if ($user->email_verified_at) {
                    if (is_object($user->email_verified_at) && method_exists($user->email_verified_at, 'format')) {
                        $emailVerifiedAt = $user->email_verified_at->format('Y-m-d H:i:s');
                    } else if (is_string($user->email_verified_at)) {
                        $emailVerifiedAt = $user->email_verified_at;
                    }
                }

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_name' => $this->getRoleName($user->role),
                    'created_at' => $createdAt,
                    'email_verified_at' => $emailVerifiedAt
                ];
            });

            return response()->json([
                'success' => true,
                'message' => 'Users retrieved successfully',
                'data' => $userData
            ]);
        } catch (\Exception $e) {
            Log::error('Get Users Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve users',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function updateRole(Request $request, $id)
    {
        try {
            $admin = Auth::user();

            if (!$admin || ($admin->role !== '1' && $admin->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'role' => 'required|in:0,1'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $user = User::find($id);

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found'
                ], 404);
            }

            if ($user->id === $admin->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot change your own role'
                ], 403);
            }

            $oldRole = $user->role;
            $user->role = $request->role;
            $user->save();

            $createdAt = null;
            if ($user->created_at) {
                if (is_object($user->created_at) && method_exists($user->created_at, 'format')) {
                    $createdAt = $user->created_at->format('Y-m-d H:i:s');
                } else if (is_string($user->created_at)) {
                    $createdAt = $user->created_at;
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'User role updated successfully',
                'data' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_name' => $this->getRoleName($user->role),
                    'created_at' => $createdAt
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Update User Role Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update user role',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function show($id)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $targetUser = User::find($id);

            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found'
                ], 404);
            }

            return response()->json([
                'success' => true,
                'message' => 'User retrieved successfully',
                'data' => [
                    'id' => $targetUser->id,
                    'name' => $targetUser->name,
                    'email' => $targetUser->email,
                    'role' => $targetUser->role,
                    'role_name' => $this->getRoleName($targetUser->role),
                    'created_at' => $targetUser->created_at ? $targetUser->created_at->format('Y-m-d H:i:s') : null,
                    'email_verified_at' => $targetUser->email_verified_at ? $targetUser->email_verified_at->format('Y-m-d H:i:s') : null
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Get User Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to retrieve user',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function store(Request $request)
    {
        try {
            $admin = Auth::user();

            if (!$admin || ($admin->role !== '1' && $admin->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:255',
                'email' => 'required|string|email|max:255|unique:users',
                'password' => 'required|string|min:8',
                'role' => 'sometimes|in:0,1'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'role' => $request->role ?? '0'
            ]);

            Log::info("New user created by admin", [
                'admin_id' => $admin->id,
                'admin_name' => $admin->name,
                'new_user_id' => $user->id,
                'new_user_email' => $user->email,
                'new_user_role' => $user->role
            ]);

            return response()->json([
                'success' => true,
                'message' => 'User created successfully',
                'data' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_name' => $this->getRoleName($user->role)
                ]
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create User Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to create user',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function update(Request $request, $id)
    {
        try {
            $admin = Auth::user();

            if (!$admin || ($admin->role !== '1' && $admin->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $user = User::find($id);

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found'
                ], 404);
            }

            $validator = Validator::make($request->all(), [
                'name' => 'sometimes|string|max:255',
                'email' => 'sometimes|string|email|max:255|unique:users,email,' . $id,
                'password' => 'sometimes|string|min:8'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors()
                ], 422);
            }

            if ($request->has('name')) {
                $user->name = $request->name;
            }

            if ($request->has('email')) {
                $user->email = $request->email;
            }

            if ($request->has('password')) {
                $user->password = Hash::make($request->password);
            }

            $user->save();

            return response()->json([
                'success' => true,
                'message' => 'User updated successfully',
                'data' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_name' => $this->getRoleName($user->role)
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Update User Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update user',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function destroy($id)
    {
        try {
            $admin = Auth::user();

            if (!$admin || ($admin->role !== '1' && $admin->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $user = User::find($id);

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found'
                ], 404);
            }

            if ($user->id === $admin->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot delete your own account'
                ], 403);
            }

            if ($user->orders()->count() > 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete user with existing orders'
                ], 400);
            }

            $userName = $user->name;
            $userEmail = $user->email;
            $user->delete();

            Log::info("User deleted by admin", [
                'admin_id' => $admin->id,
                'admin_name' => $admin->name,
                'deleted_user_name' => $userName,
                'deleted_user_email' => $userEmail
            ]);

            return response()->json([
                'success' => true,
                'message' => 'User deleted successfully'
            ]);
        } catch (\Exception $e) {
            Log::error('Delete User Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete user',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function search(Request $request)
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $searchTerm = $request->get('q', '');

            if (strlen($searchTerm) < 2) {
                return response()->json([
                    'success' => true,
                    'data' => []
                ]);
            }

            $users = User::where('name', 'LIKE', "%{$searchTerm}%")
                ->orWhere('email', 'LIKE', "%{$searchTerm}%")
                ->limit(10)
                ->get()
                ->map(function ($user) {
                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'role' => $user->role,
                        'role_name' => $this->getRoleName($user->role)
                    ];
                });

            return response()->json([
                'success' => true,
                'message' => 'Search results retrieved',
                'data' => $users
            ]);
        } catch (\Exception $e) {
            Log::error('Search Users Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to search users',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function userStats()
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
            $totalAdmins = User::where('role', '1')->count();
            $totalCustomers = User::where('role', '0')->count();
            $verifiedUsers = User::whereNotNull('email_verified_at')->count();
            $newUsersToday = User::whereDate('created_at', today())->count();
            $newUsersThisWeek = User::whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()])->count();
            $newUsersThisMonth = User::whereMonth('created_at', now()->month)->count();

            return response()->json([
                'success' => true,
                'message' => 'User statistics retrieved',
                'data' => [
                    'total_users' => $totalUsers,
                    'total_admins' => $totalAdmins,
                    'total_customers' => $totalCustomers,
                    'verified_users' => $verifiedUsers,
                    'unverified_users' => $totalUsers - $verifiedUsers,
                    'new_users_today' => $newUsersToday,
                    'new_users_this_week' => $newUsersThisWeek,
                    'new_users_this_month' => $newUsersThisMonth
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('User Stats Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get user statistics',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function recent()
    {
        try {
            $user = Auth::user();

            if (!$user || ($user->role !== '1' && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Admin access required.'
                ], 403);
            }

            $recentUsers = User::orderBy('created_at', 'desc')
                ->limit(10)
                ->get()
                ->map(function ($user) {
                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'role' => $user->role,
                        'role_name' => $this->getRoleName($user->role),
                        'created_at' => $user->created_at ? $user->created_at->format('Y-m-d H:i:s') : null
                    ];
                });

            return response()->json([
                'success' => true,
                'message' => 'Recent users retrieved',
                'data' => $recentUsers
            ]);
        } catch (\Exception $e) {
            Log::error('Recent Users Error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get recent users',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    private function getRoleName($role): string
    {
        return $role === '1' ? 'Admin' : 'Customer';
    }
}
