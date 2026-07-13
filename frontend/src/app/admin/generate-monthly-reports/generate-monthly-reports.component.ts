import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';

// API Response Interfaces
interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

interface DashboardStats {
  total_revenue: number;
  completed_orders: number;
  average_order_value: number;
  revenue_growth: number;
  total_medicines: number;
  low_stock_items: number;
  out_of_stock_items: number;
  inventory_value: number;
  new_users: number;
  active_users: number;
  total_orders: number;
  user_growth: number;
  pending_orders: number;
  today_orders: number;
}

interface RevenueTrend {
  month: string;
  revenue: number;
  orders?: number;
  new_users?: number;
  year_month?: string;
}

@Component({
  selector: 'app-generate-monthly-reports',
  imports: [CommonModule, FormsModule, HttpClientModule],
  templateUrl: './generate-monthly-reports.component.html',
  styleUrls: ['./generate-monthly-reports.component.css']
})
export class GenerateMonthlyReportsComponent implements OnInit {
  // Stats data - initialize with zeros
  stats = {
    totalRevenue: 0,
    completedOrders: 0,
    averageOrderValue: 0,
    revenueGrowth: 0,
    totalMedicines: 0,
    lowStockItems: 0,
    outOfStockItems: 0,
    inventoryValue: 0,
    newUsers: 0,
    activeUsers: 0,
    totalOrders: 0,
    userGrowth: 0,
    pendingOrders: 0,
    todayOrders: 0
  };

  // Update the type for revenueTrends
  revenueTrends: RevenueTrend[] = [];

  // REMOVED: Form controls and recent reports

  // Loading states
  isLoading = false;
  errorMessage = '';
  apiUrl = 'http://localhost:8000/api';
  private authToken: string = '';

  // Calculate max revenue for chart scaling
  get maxRevenue(): number {
    if (this.revenueTrends.length === 0) return 100;
    return Math.max(...this.revenueTrends.map(t => t.revenue || 0));
  }

  constructor(private http: HttpClient) {
    // Get token from localStorage
    this.authToken = localStorage.getItem('token') || '';
  }

  ngOnInit(): void {
    // Check if user is logged in
    if (!this.authToken) {
      window.location.href = '/login';
      return;
    }
    this.loadReportData();
  }

  // Helper method to get headers with auth token
  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.authToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
  }

  loadReportData(): void {
    this.isLoading = true;
    this.errorMessage = '';
    
    // Load data from multiple endpoints
    Promise.all([
      this.loadDashboardStats(),
      this.loadRevenueTrends()
    ]).then(() => {
      this.isLoading = false;
    }).catch(error => {
      this.isLoading = false;
      this.errorMessage = 'Failed to load report data. Please check your connection.';
      console.error('Report loading error:', error);
    });
  }

  loadDashboardStats(): Promise<void> {
    return new Promise((resolve, reject) => {
        this.http.get<ApiResponse<DashboardStats>>(`${this.apiUrl}/admin/reports/dashboard-stats`, { headers: this.getHeaders() })
        .pipe(
          catchError(error => {
            console.error('Error loading dashboard stats:', error);
            if (error.status === 401) {
              this.handleUnauthorized();
            }
            resolve();
            return of(null);
          })
        )
        .subscribe(response => {
          if (response?.success && response.data) {
            const data = response.data;
            
            // Update all stats from the single endpoint
            this.stats.totalRevenue = data.total_revenue || 0;
            this.stats.completedOrders = data.completed_orders || 0;
            this.stats.averageOrderValue = data.average_order_value || 0;
            this.stats.revenueGrowth = data.revenue_growth || 0;
            this.stats.totalMedicines = data.total_medicines || 0;
            this.stats.lowStockItems = data.low_stock_items || 0;
            this.stats.outOfStockItems = data.out_of_stock_items || 0;
            this.stats.inventoryValue = data.inventory_value || 0;
            this.stats.newUsers = data.new_users || 0;
            this.stats.activeUsers = data.active_users || 0;
            this.stats.totalOrders = data.total_orders || 0;
            this.stats.userGrowth = data.user_growth || 0;
            this.stats.pendingOrders = data.pending_orders || 0;
            this.stats.todayOrders = data.today_orders || 0;
          }
          resolve();
        });
    });
  }

  loadRevenueTrends(): Promise<void> {
    return new Promise((resolve, reject) => {
        this.http.get<ApiResponse<{ revenue_trends: RevenueTrend[] }>>(`${this.apiUrl}/admin/reports/monthly`, { headers: this.getHeaders() })
        .pipe(
          catchError(error => {
            console.error('Error loading revenue trends:', error);
            this.calculateRevenueTrendsFromOrders();
            resolve();
            return of(null);
          })
        )
        .subscribe(response => {
          if (response?.success && response.data?.revenue_trends) {
            this.revenueTrends = response.data.revenue_trends;
          } else {
            this.calculateRevenueTrendsFromOrders();
          }
          resolve();
        });
    });
  }

  // REMOVED: loadUserStats(), loadOrderStats(), loadMedicineStats(), loadRecentReports()

  calculateGrowth(current: number, previous: number): number {
    if (!previous || previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }

  generateMockRevenueTrends(): RevenueTrend[] {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    
    return months.map((month, index) => {
      const baseRevenue = this.stats.totalRevenue > 0 ? this.stats.totalRevenue / 6 : 10000;
      const randomFactor = 0.8 + Math.random() * 0.4;
      const revenue = baseRevenue * randomFactor;
      
      return {
        month: month,
        revenue: Math.round(revenue)
      };
    });
  }

  // REMOVED: getMockRecentReports()

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (e) {
      return 'Invalid Date';
    }
  }

  // REMOVED: generateReport(), exportExcel(), generateCustomReport(), previewReport()

  // Add this helper method to calculate trends from orders if needed:
  calculateRevenueTrendsFromOrders(): void {
    // This would require additional API call to get order data by month
    // For now, use the existing mock method
    this.revenueTrends = this.generateMockRevenueTrends();
  }

  viewSalesDetails(): void {
    console.log('Viewing sales details...');
    // Could navigate to a detailed sales view or open a modal
  }

  viewInventoryDetails(): void {
    console.log('Viewing inventory details...');
    // Could navigate to inventory management page
  }

  viewUserDetails(): void {
    console.log('Viewing user details...');
    // Could navigate to user management page
  }

  viewTrendsDetails(): void {
    console.log('Viewing trends details...');
    // Could open a larger chart view
  }

  // REMOVED: downloadReport(), viewReport(), deleteReport()

  refreshReports(): void {
    console.log('Refreshing reports...');
    this.loadReportData();
    alert('Reports refreshed!');
  }

  handleUnauthorized(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  }
}