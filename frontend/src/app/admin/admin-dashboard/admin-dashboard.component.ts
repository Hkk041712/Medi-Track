import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: string;
}

interface Medicine {
  MCode: string;
  MName: string;
  MCategory: string;
  MPrice: number;
  MStock: number;
  MAvailability: boolean;
  MStart_Validation?: string;
  MEnd_Validation?: string;
}

interface Order {
  id: number;
  order_number: string;
  user_id: number;
  user_name?: string;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  status: string;
  shipping_address?: string;
  created_at: string;
  updated_at: string;
}

interface Stats {
  totalUsers: number;
  totalOrders: number;
  totalMedicines: number;
  pendingOrders: number;
  completedOrders: number;
  revenue: number;
  lowStockCount: number;
  todayOrders: number;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [CommonModule, RouterModule, FormsModule, HttpClientModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit {
  adminUser = {
    name: 'Loading...',
    email: 'Loading...',
    role: 'Administrator'
  };

  stats: Stats = {
    totalUsers: 0,
    totalOrders: 0,
    totalMedicines: 0,
    pendingOrders: 0,
    completedOrders: 0,
    revenue: 0,
    lowStockCount: 0,
    todayOrders: 0
  };

  recentUsers: User[] = [];
  recentOrders: Order[] = [];
  lowStockMedicines: Medicine[] = [];

  isLoading = false;
  errorMessage = '';
  apiUrl = 'http://localhost:8000/api';
  private authToken: string = '';
  
  lastUpdated: Date = new Date();

  constructor(private http: HttpClient) {
    this.authToken = localStorage.getItem('token') || '';
  }

  ngOnInit() {
    if (!this.authToken) {
      window.location.href = '/login';
      return;
    }
    this.loadDashboardData();
  }

  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.authToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
  }

  loadDashboardData() {
    this.isLoading = true;
    this.errorMessage = '';
    
    this.http.get<any>(`${this.apiUrl}/admin/dashboard`, { headers: this.getHeaders() })
      .pipe(
        catchError(error => {
          console.error('Error loading dashboard data:', error);
          this.errorMessage = 'Failed to load dashboard data. Please check your connection.';
          if (error.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
          }
          this.isLoading = false;
          return of(null);
        })
      )
      .subscribe(response => {
        this.isLoading = false;
        if (response && response.success) {
          this.processDashboardData(response.data);
          this.loadAdminUserInfo();
          this.lastUpdated = new Date();
        } else {
          this.errorMessage = response?.message || 'Failed to load dashboard data';
        }
      });
  }

  loadAdminUserInfo() {
    this.http.get<any>(`${this.apiUrl}/user`, { headers: this.getHeaders() })
      .pipe(
        catchError(error => {
          console.error('Error loading user info:', error);
          if (error.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
          }
          return of(null);
        })
      )
      .subscribe(response => {
        if (response) {
          this.adminUser = {
            name: response.name || 'Admin User',
            email: response.email || 'admin@meditrack.com',
            role: this.getRoleText(response.role)
          };
        }
      });
  }

  processDashboardData(data: any) {
    if (!data) return;
    
    this.stats = {
      totalUsers: data.user_stats?.total ?? 0,
      totalOrders: data.order_stats?.total ?? 0,
      totalMedicines: data.medicine_stats?.total ?? 0,
      pendingOrders: data.order_stats?.pending ?? 0,
      completedOrders: data.order_stats?.completed ?? 0,
      revenue: parseFloat(data.order_stats?.revenue) || 0,
      lowStockCount: data.low_stock_medicines?.length ?? 0,
      todayOrders: data.order_stats?.today ?? 0
    };

    this.recentUsers = data.recent_users?.map((user: any) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: this.getRoleText(user.role),
      created_at: user.created_at
    })) || [];

    this.recentOrders = data.recent_orders?.map((order: any) => ({
      id: order.id,
      order_number: order.order_number,
      user_id: order.user_id,
      user_name: order.user?.name || 'Customer',
      subtotal: parseFloat(order.subtotal) || 0,
      tax: parseFloat(order.tax) || 0,
      shipping: parseFloat(order.shipping) || 0,
      total: parseFloat(order.total) || 0,
      status: this.getStatusText(order.status),
      shipping_address: order.shipping_address,
      created_at: order.created_at,
      updated_at: order.updated_at
    })) || [];

    this.lowStockMedicines = data.low_stock_medicines?.map((medicine: any) => ({
      MCode: medicine.MCode,
      MName: medicine.MName,
      MCategory: medicine.MCategory,
      MPrice: parseFloat(medicine.MPrice) || 0,
      MStock: medicine.MStock,
      MAvailability: medicine.MAvailability === 1 || medicine.MAvailability === true,
      MStart_Validation: medicine.MStart_Validation,
      MEnd_Validation: medicine.MEnd_Validation
    })) || [];
  }

  scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(price);
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'Pending': 'status-pending',
      'Processing': 'status-processing',
      'Completed': 'status-completed',
      'Delivered': 'status-delivered',
      'Cancelled': 'status-cancelled'
    };
    return statusMap[status] || 'status-default';
  }

  getStatusText(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  getRoleText(role: string): string {
    switch(role) {
      case '1':
      case 'admin':
        return 'Administrator';
      case '0':
      case 'customer':
        return 'Customer';
      default:
        return role;
    }
  }

  getRoleClass(role: string): string {
    const roleText = this.getRoleText(role);
    if (roleText === 'Administrator') return 'role-admin';
    if (roleText === 'Customer') return 'role-customer';
    return 'role-default';
  }

  getStockClass(stock: number): string {
    if (stock <= 5) return 'stock-critical';
    if (stock <= 15) return 'stock-low';
    if (stock <= 30) return 'stock-medium';
    return 'stock-high';
  }

  getStockText(stock: number): string {
    if (stock <= 5) return 'Critical Stock';
    if (stock <= 15) return 'Low Stock';
    if (stock <= 30) return 'Medium Stock';
    return 'In Stock';
  }

  getAvailabilityText(availability: boolean): string {
    return availability ? 'Available' : 'Out of Stock';
  }

  getAvailabilityClass(availability: boolean): string {
    return availability ? 'status-completed' : 'status-cancelled';
  }

  get adminName(): string {
    return this.adminUser?.name || 'Administrator';
  }

  get adminRole(): string {
    return this.adminUser?.role || 'Super Admin';
  }

  get totalUsers(): number {
    return this.stats?.totalUsers ?? 0;
  }

  get totalOrders(): number {
    return this.stats?.totalOrders ?? 0;
  }

  get totalMedicines(): number {
    return this.stats?.totalMedicines ?? 0;
  }

  get revenue(): number {
    return this.stats?.revenue ?? 0;
  }

  get pendingOrders(): number {
    return this.stats?.pendingOrders ?? 0;
  }

  get lowStockCount(): number {
    return this.stats?.lowStockCount ?? 0;
  }

  get todayOrders(): number {
    return this.stats?.todayOrders ?? 0;
  }

  get hasRecentOrders(): boolean {
    return this.recentOrders && this.recentOrders.length > 0;
  }

  get hasRecentUsers(): boolean {
    return this.recentUsers && this.recentUsers.length > 0;
  }

  get hasLowStockMedicines(): boolean {
    return this.lowStockMedicines && this.lowStockMedicines.length > 0;
  }

  logout() {
    this.http.post(`${this.apiUrl}/logout`, {}, { headers: this.getHeaders() })
      .pipe(
        catchError(error => {
          console.error('Logout error:', error);
          return of(null);
        })
      )
      .subscribe(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      });
  }
  
  refreshData() {
    this.loadDashboardData();
  }
}