import { Component, OnInit ,Injectable} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule, HttpClient, HttpParams } from '@angular/common/http';
import { lastValueFrom, Observable } from 'rxjs';

export interface OrderStats {
  total_orders: number;
  pending_orders: number;
  processing_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  total_spent: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: '0' | '1';
  role_name: string;
  registered_at: string | Date;
  order_stats: OrderStats;
  last_order: string | Date | null;
}

export interface UserOrderStatsResponse {
  success: boolean;
  message: string;
  data: {
    users: User[];
    pagination: {
      total: number;
      per_page: number;
      current_page: number;
      last_page: number;
      from: number;
      to: number;
    };
  };
}

export interface OrderItem {
  medicine_code: string;
  medicine_name: string;
  price: number;
  quantity: number;
  total: number;
}

export interface Order {
  id: number;
  order_number: string;
  status: string;
  status_text: string;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  created_at: string | Date;
  items_count: number;
  items: OrderItem[];
}

export interface UserDetailResponse {
  success: boolean;
  message: string;
  data: {
    user: {
      id: number;
      name: string;
      email: string;
      role: string;
      role_name: string;
      registered_at: string;
    };
    summary: {
      total_orders: number;
      total_spent: number;
      average_order_value: number;
      most_ordered_medicine: { name: string; quantity: number } | null;
      first_order_date: string | null;
      last_order_date: string | null;
      status_breakdown: {
        pending: number;
        processing: number;
        completed: number;
        cancelled: number;
      };
    };
    orders: Order[];
  };
}

export interface TopCustomer {
  id: number;
  name: string;
  email: string;
  total_spent: number;
  order_count: number;
}

export interface SummaryStatsResponse {
  success: boolean;
  message: string;
  data: {
    user_stats: {
      total_users: number;
      total_customers: number;
      users_with_orders: number;
      users_without_orders: number;
      customers_with_orders: number;
      monthly_active_users: number;
      conversion_rate: number;
      customer_conversion_rate: number;
    };
    order_stats: {
      total_orders: number;
      total_revenue: number;
      avg_orders_per_user: number;
      avg_order_value: number;
    };
    top_customers: TopCustomer[];
  };
}

@Injectable({
  providedIn: 'root'
})
export class UserOrderStatsService {
  private apiUrl = 'http://localhost:8000/api/admin/user-order-stats';

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('token') || localStorage.getItem('access_token');
    
    return {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };
  }

  getUsers(params?: any): Observable<UserOrderStatsResponse> {
    let httpParams = new HttpParams();
    
    if (params) {
      if (params.search) httpParams = httpParams.set('search', params.search);
      if (params.role && params.role !== 'all') httpParams = httpParams.set('role', params.role);
      if (params.sort_by) httpParams = httpParams.set('sort_by', params.sort_by);
      if (params.sort_order) httpParams = httpParams.set('sort_order', params.sort_order);
      if (params.per_page) httpParams = httpParams.set('per_page', params.per_page);
      if (params.page) httpParams = httpParams.set('page', params.page);
    }
    
    return this.http.get<UserOrderStatsResponse>(this.apiUrl, { 
      params: httpParams,
      ...this.getHeaders()
    });
  }

  getSummary(): Observable<SummaryStatsResponse> {
    return this.http.get<SummaryStatsResponse>(`${this.apiUrl}/summary`, this.getHeaders());
  }

  getUserDetails(userId: number): Observable<UserDetailResponse> {
    return this.http.get<UserDetailResponse>(`${this.apiUrl}/${userId}`, this.getHeaders());
  }
}

@Component({
  selector: 'app-user-order-stats',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  providers: [UserOrderStatsService],
  templateUrl: './user-order-stats.component.html',
  styleUrl: './user-order-stats.component.css'
})
export class UserOrderStatsComponent implements OnInit {
  allUsers: User[] = [];
  filteredUsers: User[] = [];
  summaryStats: SummaryStatsResponse['data'] | null = null;
  selectedUser: User | null = null;
  userOrders: Order[] = [];
  
  loading: boolean = false;
  loadingUserDetails: boolean = false;
  error: string | null = null;
  activeTab: string = 'list';
  
  searchTerm: string = '';
  roleFilter: string = 'all';
  sortBy: string = 'total_spent';
  sortOrder: string = 'desc';

  private searchDebounceTimer: any;

  constructor(private userOrderStatsService: UserOrderStatsService) {}

  ngOnInit(): void {
    this.loadSummary();
    this.loadUsers();
  }

  loadSummary(): void {
    this.loading = true;
    this.error = null;
    
    this.userOrderStatsService.getSummary().subscribe({
      next: (response) => {
        if (response.success) {
          this.summaryStats = response.data;
        }
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading summary:', err);
        this.error = err.error?.message || 'Failed to load summary statistics';
        this.loading = false;
      }
    });
  }

  loadUsers(): void {
    this.loading = true;
    this.error = null;
    
    const params: any = {
      sort_by: this.sortBy,
      sort_order: this.sortOrder,
      per_page: 100
    };
    
    if (this.searchTerm && this.searchTerm.trim() !== '') {
      params.search = this.searchTerm.trim();
    }
    
    if (this.roleFilter !== 'all') {
      params.role = this.roleFilter;
    }
    
    this.userOrderStatsService.getUsers(params).subscribe({
      next: (response) => {
        if (response.success) {
          this.allUsers = response.data.users.map(user => ({
            ...user,
            registered_at: new Date(user.registered_at),
            last_order: user.last_order ? new Date(user.last_order) : null
          }));
          
          this.applyClientSideSorting();
        }
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading users:', err);
        this.error = err.error?.message || 'Failed to load users. Please try again.';
        this.loading = false;
      }
    });
  }

  loadUserDetails(userId: number): void {
    this.loadingUserDetails = true;
    this.error = null;
    
    this.userOrderStatsService.getUserDetails(userId).subscribe({
      next: (response) => {
        if (response.success) {
          this.selectedUser = this.allUsers.find(u => u.id === userId) || null;
          
          this.userOrders = response.data.orders.map(order => ({
            ...order,
            created_at: new Date(order.created_at)
          }));
          
          this.activeTab = 'details';
        }
        this.loadingUserDetails = false;
      },
      error: (err) => {
        console.error('Error loading user details:', err);
        this.error = err.error?.message || 'Failed to load user details';
        this.loadingUserDetails = false;
      }
    });
  }

  onSearchChange(): void {
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    
    this.searchDebounceTimer = setTimeout(() => {
      this.loadUsers();
    }, 500);
  }

  onRoleChange(): void {
    this.loadUsers();
  }

  applyClientSideSorting(): void {
    let filtered = [...this.allUsers];
    
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;
      
      switch (this.sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'total_orders':
          aValue = a.order_stats.total_orders;
          bValue = b.order_stats.total_orders;
          break;
        case 'total_spent':
          aValue = a.order_stats.total_spent;
          bValue = b.order_stats.total_spent;
          break;
        case 'registered_at':
          aValue = new Date(a.registered_at).getTime();
          bValue = new Date(b.registered_at).getTime();
          break;
        case 'last_order':
          aValue = a.last_order ? new Date(a.last_order).getTime() : 0;
          bValue = b.last_order ? new Date(b.last_order).getTime() : 0;
          break;
        default:
          aValue = a.order_stats.total_spent;
          bValue = b.order_stats.total_spent;
      }
      
      if (this.sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });
    
    this.filteredUsers = filtered;
  }

  backToList(): void {
    this.activeTab = 'list';
    this.selectedUser = null;
    this.userOrders = [];
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.roleFilter = 'all';
    this.sortBy = 'total_spent';
    this.sortOrder = 'desc';
    this.loadUsers();
  }

  sort(column: string): void {
    if (this.sortBy === column) {
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = column;
      this.sortOrder = 'desc';
    }
    this.loadUsers();
  }

  getSortIcon(column: string): string {
    if (this.sortBy !== column) return '↕️';
    return this.sortOrder === 'asc' ? '↑' : '↓';
  }

  formatCurrency(value: number): string {
    return '$' + value.toFixed(2);
  }

  formatDate(date: Date | string | null): string {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getStatusBadgeClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'pending': 'badge-warning',
      'processing': 'badge-info',
      'completed': 'badge-success',
      'delivered': 'badge-success',
      'cancelled': 'badge-danger'
    };
    return statusMap[status] || 'badge-secondary';
  }

  getFilteredCount(): number {
    return this.filteredUsers.length;
  }

  getTotalCount(): number {
    return this.allUsers.length;
  }
}