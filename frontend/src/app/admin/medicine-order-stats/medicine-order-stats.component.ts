import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule, HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-medicine-order-stats',
  standalone: true,
  imports: [CommonModule, HttpClientModule, FormsModule],
  templateUrl: './medicine-order-stats.component.html',
  styleUrls: ['./medicine-order-stats.component.css']
})
export class MedicineOrderStatsComponent implements OnInit {
  statsData: any = null;
  loading: boolean = true;
  error: string | null = null;
  
  activeTab: string = 'overview';
  
  colors: string[] = ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b', '#5a5c69', '#6f42c1', '#fd7e14', '#20c9a6', '#858796'];
  
  lastUpdated: Date = new Date();

  private authToken: string = '';
  apiBaseUrl = 'http://127.0.0.1:8000/api';

  constructor(private http: HttpClient) {
    this.authToken = localStorage.getItem('token') || '';
  }

  ngOnInit(): void {
    this.loadStats();
  }

  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.authToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
  }

  loadStats(): void {
    this.loading = true;
    this.error = null;

    const params = new HttpParams()
      .set('period', 'this_month')
      .set('limit', '10');

    this.http.get(`${this.apiBaseUrl}/admin/medicine-order-stats`, { 
      params,
      headers: this.getHeaders()
    })
    .subscribe({
      next: (response: any) => {
        if (response.success) {
          this.statsData = response.data;
          this.lastUpdated = new Date();
        } else {
          this.error = response.message || 'Failed to load statistics';
        }
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading medicine order stats:', err);
        if (err.status === 401) {
          this.error = 'Your session has expired. Please login again.';
          setTimeout(() => {
            window.location.href = '/login';
          }, 2000);
        } else {
          this.error = err.error?.message || 'Error connecting to server. Please try again.';
        }
        this.loading = false;
      }
    });
  }

  setActiveTab(tab: string): void {
    this.activeTab = tab;
  }

  formatCurrency(value: any): string {
    if (value === undefined || value === null) return '$0.00';
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return '$' + num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  formatNumber(value: any): string {
    if (value === undefined || value === null) return '0';
    const num = typeof value === 'string' ? parseInt(value, 10) : value;
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  getStockStatusClass(status: string): string {
    switch(status) {
      case 'High Stock': return 'badge-success';
      case 'Medium Stock': return 'badge-info';
      case 'Low Stock': return 'badge-warning';
      case 'Out of Stock': return 'badge-danger';
      default: return 'badge-secondary';
    }
  }

  getPercentageWidth(percentage: any): string {
    const num = typeof percentage === 'string' ? parseFloat(percentage) : percentage || 0;
    return num + '%';
  }

  getColor(index: number): string {
    return this.colors[index % this.colors.length];
  }

  getPeriodLabel(): string {
    const now = new Date();
    return now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  getTopSellingMedicinesPreview(): any[] {
    if (!this.statsData?.top_selling_medicines) return [];
    return this.statsData.top_selling_medicines.slice(0, 5);
  }

  hasTopSellingMedicines(): boolean {
    return !!(this.statsData?.top_selling_medicines?.length);
  }

  getTopSellingMedicines(): any[] {
    return this.statsData?.top_selling_medicines || [];
  }

  hasCategories(): boolean {
    return !!(this.statsData?.medicine_categories?.length);
  }

  getTopCategories(): any[] {
    if (!this.statsData?.medicine_categories) return [];
    return this.statsData.medicine_categories.slice(0, 5);
  }

  getCategories(): any[] {
    return this.statsData?.medicine_categories || [];
  }

  getAveragePrice(): number {
    return this.statsData?.price_distribution?.average_price || 0;
  }

  getMaxPrice(): number {
    return this.statsData?.price_distribution?.max_price || 0;
  }

  getPriceRangePercentage(value: number): number {
    const total = this.statsData?.stock_status?.total_medicines || 1;
    return (value / total) * 100 || 0;
  }

  getMonthlyTrends(): any[] {
    return this.statsData?.monthly_trends || [];
  }

  getLastSixMonths(): any[] {
    if (!this.statsData?.monthly_trends) return [];
    return this.statsData.monthly_trends.slice(-6);
  }

  getMonthAbbrev(monthStr: string): string {
    return monthStr?.split(' ')[0] || '';
  }

  getMaxRevenue(): number {
    if (!this.statsData?.monthly_trends || this.statsData.monthly_trends.length === 0) {
      return 1000;
    }
    const revenues = this.statsData.monthly_trends.map((m: any) => m.total_revenue || 0);
    return Math.max(...revenues, 1000);
  }

  getBarHeight(revenue: number): number {
    const maxRevenue = this.getMaxRevenue();
    return (revenue / maxRevenue) * 120 || 0;
  }

  getTopByFrequency(): any[] {
    if (!this.statsData?.order_frequency?.top_by_frequency) return [];
    return this.statsData.order_frequency.top_by_frequency.slice(0, 5);
  }

  getTotalFrequentItems(): number {
    if (!this.statsData?.order_frequency?.frequency_distribution) {
      return 1;
    }
    const distribution = this.statsData.order_frequency.frequency_distribution;
    let total = 0;
    for (const key in distribution) {
      total += distribution[key] || 0;
    }
    return total || 1;
  }

  getFrequencyPercentage(value: number): number {
    const total = this.getTotalFrequentItems();
    return (value / total) * 100 || 0;
  }

  getFrequencyDistribution(): any[] {
    if (!this.statsData?.order_frequency?.frequency_distribution) return [];
    const distribution = this.statsData.order_frequency.frequency_distribution;
    const result = [];
    for (const key in distribution) {
      if (Object.prototype.hasOwnProperty.call(distribution, key)) {
        result.push({
          key: key,
          value: distribution[key]
        });
      }
    }
    return result;
  }

  getPriceRanges(): any[] {
    if (!this.statsData?.price_distribution?.price_ranges) return [];
    const ranges = this.statsData.price_distribution.price_ranges;
    const result = [];
    for (const key in ranges) {
      if (Object.prototype.hasOwnProperty.call(ranges, key)) {
        result.push({
          key: key,
          value: ranges[key]
        });
      }
    }
    return result;
  }

  getLowStockMedicines(): any[] {
    if (!this.statsData?.top_selling_medicines) return [];
    return this.statsData.top_selling_medicines
      .filter((m: any) => m.current_stock <= 15)
      .slice(0, 5);
  }

  hasLowStockMedicines(): boolean {
    return this.getLowStockMedicines().length > 0;
  }

  getLowStockMedicine(index: number): any {
    const medicines = this.getLowStockMedicines();
    return medicines[index] || null;
  }

  getLowStockCount(): number {
    return this.getLowStockMedicines().length;
  }

  getLowStockIndices(): number[] {
    const count = Math.min(this.getLowStockCount(), 5);
    return Array.from({length: count}, (_, i) => i);
  }

  getLowStockPercentage(stock: number): number {
    return (stock / 15) * 100 || 0;
  }
}