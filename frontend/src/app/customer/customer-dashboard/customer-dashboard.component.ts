import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';

@Component({
  selector: 'app-customer-dashboard',
  imports: [CommonModule, RouterModule, HttpClientModule],
  templateUrl: './customer-dashboard.component.html',
  styleUrls: ['./customer-dashboard.component.css']
})
export class CustomerDashboardComponent implements OnInit {
  user: any = null;
  orderCount: number = 0;
  medicineCount: number = 0;
  activeOrders: number = 0;
  featuredMedicines: any[] = [];
  recentOrders: any[] = [];
  isLoading: boolean = true;
  errorMessage: string = '';

  private apiBaseUrl = 'http://localhost:8000/api';
  private featuredMedicinesUrl = `${this.apiBaseUrl}/medicines/featured`; 
  private medicinesStatsUrl = `${this.apiBaseUrl}/medicines/statistics`; 
  private userOrdersUrl = `${this.apiBaseUrl}/orders`;
  private orderStatsUrl = `${this.apiBaseUrl}/orders/statistics`;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    let userData = localStorage.getItem('user');
    if (!userData) {
      userData = localStorage.getItem('currentUser');
    }
    
    if (userData) {
      this.user = JSON.parse(userData);
    }

    this.loadDashboardData();
  }

  loadDashboardData() {
    this.isLoading = true;
    this.errorMessage = '';
    this.http.get<any>(this.featuredMedicinesUrl).subscribe({
      next: (response) => {
        if (response.success && response.featured_medicines) {
          this.featuredMedicines = response.featured_medicines;
        } else {
          this.loadGuestMedicines();
        }
      },
      error: (error) => {
        console.warn('Featured medicines endpoint failed, falling back to guest medicines');
        this.loadGuestMedicines();
      }
    });

    this.http.get<any>(this.medicinesStatsUrl).subscribe({
      next: (response) => {
        if (response.success && response.statistics) {
          this.medicineCount = response.statistics.total_medicines || 0;
        }
      },
      error: (error) => {
        this.medicineCount = 0;
      }
    });
    this.loadUserOrders();
    this.loadOrderStatistics();
  }

  private loadGuestMedicines() {
    this.http.get<any>(`${this.apiBaseUrl}/guest/medicines`).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.featuredMedicines = response.data.slice(0, 8);
          if (this.medicineCount === 0) {
            this.medicineCount = response.count || response.data.length;
          }
        }
        this.isLoading = false;
      },
      error: (error) => {
        this.errorMessage = 'Failed to load medicines.';
        this.isLoading = false;
      }
    });
  }

  loadUserOrders() {
    const token = localStorage.getItem('token');
    
    if (!token || !this.user?.id) {
      this.isLoading = false;
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    });
    
    this.http.get<any>(this.userOrdersUrl, { headers }).subscribe({
      next: (response) => {
        if (response.success && response.orders) {
          this.recentOrders = response.orders.slice(0, 5);
          this.orderCount = response.orders.length;

          this.recentOrders = this.recentOrders.map(order => ({
            id: order.id,
            order_number: order.order_number,
            date: new Date(order.created_at).toLocaleDateString(),
            total: order.total,
            status: this.getStatusText(order.status),
            raw_status: order.status
          }));
        }
        
        this.isLoading = false;
      },
      error: (error) => {
        this.isLoading = false;
        
        if (error.status === 401) {
          this.errorMessage = 'Please login again.';
        } else if (error.status === 0) {
          this.errorMessage = 'Cannot connect to server. Please check if Laravel backend is running.';
        }
      }
    });
  }

  loadOrderStatistics() {
    const token = localStorage.getItem('token');
    
    if (!token || !this.user?.id) {
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    });
    
    this.http.get<any>(this.orderStatsUrl, { headers }).subscribe({
      next: (response) => {
        if (response.success && response.statistics) {
          this.activeOrders = response.statistics.pending_orders || 0;
        }
      },
      error: (error) => {
      }
    });
  }

  getStatusText(status: string): string {
    const statusMap: { [key: string]: string } = {
      'pending': 'Pending',
      'processing': 'Processing',
      'shipped': 'Shipped',
      'delivered': 'Delivered',
      'cancelled': 'Cancelled'
    };
    
    return statusMap[status] || status.charAt(0).toUpperCase() + status.slice(1);
  }

  formatPrice(price: number | string): string {
    if (price === null || price === undefined) {
      return '$0.00';
    }
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    return `$${numPrice.toFixed(2)}`;
  }

  getStockClass(stock: number): string {
    if (stock === undefined || stock === null) return 'stock-low';
    if (stock >= 200) return 'stock-high';
    if (stock >= 50) return 'stock-medium';
    if (stock > 0) return 'stock-low';
    return 'stock-low';
  }

  getStockText(stock: number): string {
    if (stock === undefined || stock === null) return 'Unknown stock';
    if (stock === 0) return 'Out of stock';
    return `${stock} in stock`;
  }

  scrollToSection(sectionId: string): void {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  logout() {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
  }

  refreshData() {
    this.loadDashboardData();
  }
}