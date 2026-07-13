// manage-medicines.component.ts

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';

@Component({
  selector: 'app-manage-medicines',
  imports: [CommonModule, FormsModule],
  templateUrl: './manage-medicines.component.html',
  styleUrls: ['./manage-medicines.component.css']
})
export class ManageMedicinesComponent implements OnInit {
  private apiUrl = 'http://localhost:8000/api';

  medicines: any[] = [];
  filteredMedicines: any[] = [];
  selectedMedicines = new Set<string>();
  selectAll = false;

  isLoading = false;
  isError = false;
  errorMessage = '';

  stats = {
    totalMedicines: 0,
    inStock: 0,
    lowStock: 0,
    outOfStock: 0,
    expiringSoon: 0,
    totalValue: 0
  };

  searchQuery = '';
  selectedCategory = '';
  selectedStatus = '';
  categories: string[] = [];

  sortColumn = 'MName';
  sortDirection: 'asc' | 'desc' = 'asc';

  categoryStats: any[] = [];

  showAddModal = false;
  showEditModal = false;
  showViewModal = false;
  showStockModal = false;
  showBulkStockModal = false;
  showBulkStatusModal = false;

  currentMedicine: any = null;
  currentMedicineIndex = -1;

  medicineForm: any = {
    MCode: '',
    MName: '',
    MCategory: '',
    MPrice: 0,
    MStock: 0,
    MAvailability: true,
    MStart_Validation: null,
    MEnd_Validation: null,
    description: '',
    unit: ''
  };

  stockForm: any = {
    stock: 0,
    action: 'set'
  };

  bulkStockForm: any = {
    stock: 0,
    action: 'add'
  };

  bulkStatusForm: any = {
    availability: true
  };

  predefinedCategories = [
    'Analgesic', 'Antibiotic', 'Antihistamine', 'Antacid', 
    'Antidepressant', 'Antidiabetic', 'Cardiovascular', 'Other'
  ];

  private categoryColors = [
    '#3498db', '#2ecc71', '#e74c3c', '#f39c12', '#9b59b6', 
    '#1abc9c', '#e67e22', '#34495e', '#16a085', '#27ae60'
  ];

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadMedicines();
    this.loadStats();
  }

  private getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    };
  }

  loadMedicines(): void {
    this.isLoading = true;
    this.isError = false;

    let params = new HttpParams()
      .set('sort_by', this.sortColumn)
      .set('sort_order', this.sortDirection)
      .set('per_page', '1000');

    if (this.searchQuery) {
      params = params.set('search', this.searchQuery);
    }

    if (this.selectedCategory) {
      params = params.set('category', this.selectedCategory);
    }

    if (this.selectedStatus) {
      switch (this.selectedStatus) {
        case 'in-stock':
          params = params.set('stock_level', 'good');
          break;
        case 'low-stock':
          params = params.set('stock_level', 'low');
          break;
        case 'out-of-stock':
          params = params.set('stock_level', 'out');
          break;
      }
    }

    this.http.get(`${this.apiUrl}/admin/medicines/all`, {
      params,
      headers: this.getAuthHeaders().headers
    }).subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          this.medicines = response.data.medicines;
          this.applyClientSideFilters();
        }
        this.isLoading = false;
      },
      error: (error) => {
        this.isError = true;
        this.errorMessage = error.error?.message || 'Failed to load medicines';
        this.isLoading = false;
        console.error('Error loading medicines:', error);
      }
    });
  }

  loadStats(): void {
    this.http.get(`${this.apiUrl}/admin/medicines/stats`, {
      headers: this.getAuthHeaders().headers
    }).subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          const stats = response.data;
          this.stats = {
            totalMedicines: stats.total_medicines,
            inStock: stats.available_medicines,
            lowStock: stats.low_stock_medicines,
            outOfStock: stats.out_of_stock_medicines,
            expiringSoon: this.stats.expiringSoon,
            totalValue: stats.total_stock_value
          };
          this.updateCategoryStats(stats.categories || []);
        }
      },
      error: (error) => {
        console.error('Error loading stats:', error);
      }
    });
    this.loadExpiringSoonCount();
  }

  loadExpiringSoonCount(): void {
    this.http.get(`${this.apiUrl}/admin/medicines/all`, {
      params: new HttpParams().set('per_page', '1000'),
      headers: this.getAuthHeaders().headers
    }).subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          const medicines = response.data.medicines;
          const expiringSoon = medicines.filter((m: any) => 
            this.getDaysUntilExpiry(m) <= 30
          ).length;
          this.stats.expiringSoon = expiringSoon;
        }
      },
      error: (error) => {
        console.error('Error loading expiring count:', error);
      }
    });
  }

  loadCategories(): void {
    this.http.get(`${this.apiUrl}/medicines/categories`).subscribe({
      next: (response: any) => {
        if (response.success && response.categories) {
          this.categories = response.categories;
        }
      },
      error: (error) => {
        console.error('Error loading categories:', error);
      }
    });
  }

  getMedicine(code: string): void {
    this.http.get(`${this.apiUrl}/medicines/${code}`).subscribe({
      next: (response: any) => {
        if (response.success && response.medicine) {
          this.currentMedicine = response.medicine;
          this.showViewModal = true;
        }
      },
      error: (error) => {
        alert(error.error?.message || 'Failed to fetch medicine details');
      }
    });
  }

  createMedicine(): void {
    if (!this.medicineForm.MCode || !this.medicineForm.MName || !this.medicineForm.MCategory || 
        !this.medicineForm.MPrice || this.medicineForm.MStock === undefined) {
      alert('Please fill in all required fields');
      return;
    }

    this.http.post(`${this.apiUrl}/admin/medicines`, this.medicineForm, {
      headers: this.getAuthHeaders().headers
    }).subscribe({
      next: (response: any) => {
        if (response.success) {
          alert('Medicine created successfully!');
          this.closeAddModal();
          this.loadMedicines();
          this.loadStats();
        }
      },
      error: (error) => {
        alert(error.error?.message || 'Failed to create medicine');
      }
    });
  }

  updateMedicine(): void {
    if (!this.currentMedicine) return;

    const updateData = { ...this.currentMedicine };
    delete updateData.MCode;

    this.http.put(`${this.apiUrl}/admin/medicines/${this.currentMedicine.MCode}`, 
      updateData, {
        headers: this.getAuthHeaders().headers
      }).subscribe({
      next: (response: any) => {
        if (response.success) {
          alert('Medicine updated successfully!');
          this.closeEditModal();
          this.loadMedicines();
          this.loadStats();
        }
      },
      error: (error) => {
        alert(error.error?.message || 'Failed to update medicine');
      }
    });
  }

  updateMedicineStock(): void {
    if (!this.currentMedicine) return;
    
    if (this.stockForm.stock < 0) {
      alert('Stock cannot be negative');
      return;
    }

    this.http.put(`${this.apiUrl}/admin/medicines/${this.currentMedicine.MCode}/stock`, 
      {
        stock: this.stockForm.stock,
        action: this.stockForm.action
      }, {
        headers: this.getAuthHeaders().headers
      }).subscribe({
      next: (response: any) => {
        if (response.success) {
          alert('Stock updated successfully!');
          this.closeStockModal();
          this.loadMedicines();
          this.loadStats();
        }
      },
      error: (error) => {
        alert(error.error?.message || 'Failed to update stock');
      }
    });
  }

  deleteMedicine(medicine: any): void {
    if (confirm(`Are you sure you want to delete "${medicine.MName}"?`)) {
      this.http.delete(`${this.apiUrl}/admin/medicines/${medicine.MCode}`, {
        headers: this.getAuthHeaders().headers
      }).subscribe({
        next: (response: any) => {
          if (response.success) {
            alert('Medicine deleted successfully!');
            this.loadMedicines();
            this.loadStats();
            this.selectedMedicines.delete(medicine.MCode);
          }
        },
        error: (error) => {
          alert(error.error?.message || 'Failed to delete medicine');
        }
      });
    }
  }

  bulkUpdateStockSubmit(): void {
    if (this.selectedMedicines.size === 0) {
      alert('No medicines selected');
      return;
    }

    if (this.bulkStockForm.stock < 0) {
      alert('Stock cannot be negative');
      return;
    }

    const codes = Array.from(this.selectedMedicines);
    let completed = 0;
    let failed = 0;

    codes.forEach(code => {
      this.http.put(`${this.apiUrl}/admin/medicines/${code}/stock`, 
        {
          stock: this.bulkStockForm.stock,
          action: this.bulkStockForm.action
        }, {
          headers: this.getAuthHeaders().headers
        }).subscribe({
        next: () => {
          completed++;
          if (completed + failed === codes.length) {
            alert(`${completed} medicines updated, ${failed} failed`);
            this.closeBulkStockModal();
            this.loadMedicines();
            this.loadStats();
          }
        },
        error: () => {
          failed++;
          if (completed + failed === codes.length) {
            alert(`${completed} medicines updated, ${failed} failed`);
            this.closeBulkStockModal();
            this.loadMedicines();
            this.loadStats();
          }
        }
      });
    });
  }

  bulkUpdateStatusSubmit(): void {
    if (this.selectedMedicines.size === 0) {
      alert('No medicines selected');
      return;
    }

    const codes = Array.from(this.selectedMedicines);
    let completed = 0;
    let failed = 0;

    codes.forEach(code => {
      this.http.put(`${this.apiUrl}/admin/medicines/${code}`, 
        {
          MAvailability: this.bulkStatusForm.availability
        }, {
          headers: this.getAuthHeaders().headers
        }).subscribe({
        next: () => {
          completed++;
          if (completed + failed === codes.length) {
            alert(`${completed} medicines updated, ${failed} failed`);
            this.closeBulkStatusModal();
            this.loadMedicines();
            this.loadStats();
          }
        },
        error: () => {
          failed++;
          if (completed + failed === codes.length) {
            alert(`${completed} medicines updated, ${failed} failed`);
            this.closeBulkStatusModal();
            this.loadMedicines();
            this.loadStats();
          }
        }
      });
    });
  }

  deleteSelected(): void {
    if (this.selectedMedicines.size === 0) return;
    
    if (confirm(`Are you sure you want to delete ${this.selectedMedicines.size} selected medicine(s)?`)) {
      const codes = Array.from(this.selectedMedicines);
      let completed = 0;
      let failed = 0;

      codes.forEach(code => {
        this.http.delete(`${this.apiUrl}/admin/medicines/${code}`, {
          headers: this.getAuthHeaders().headers
        }).subscribe({
          next: () => {
            completed++;
            if (completed + failed === codes.length) {
              alert(`${completed} medicines deleted, ${failed} failed`);
              this.loadMedicines();
              this.loadStats();
              this.clearSelection();
            }
          },
          error: () => {
            failed++;
            if (completed + failed === codes.length) {
              alert(`${completed} medicines deleted, ${failed} failed`);
              this.loadMedicines();
              this.loadStats();
              this.clearSelection();
            }
          }
        });
      });
    }
  }

  openAddModal(): void {
    this.medicineForm = {
      MCode: '',
      MName: '',
      MCategory: '',
      MPrice: 0,
      MStock: 0,
      MAvailability: true,
      MStart_Validation: null,
      MEnd_Validation: null,
      description: '',
      unit: ''
    };
    this.showAddModal = true;
  }

  closeAddModal(): void {
    this.showAddModal = false;
    this.medicineForm = {
      MCode: '',
      MName: '',
      MCategory: '',
      MPrice: 0,
      MStock: 0,
      MAvailability: true,
      MStart_Validation: null,
      MEnd_Validation: null,
      description: '',
      unit: ''
    };
  }

  openEditModal(medicine: any): void {
    this.currentMedicine = { ...medicine };
    this.showEditModal = true;
  }

  closeEditModal(): void {
    this.showEditModal = false;
    this.currentMedicine = null;
  }

  openViewModal(medicine: any): void {
    this.getMedicine(medicine.MCode);
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.currentMedicine = null;
  }

  openStockModal(medicine: any): void {
    this.currentMedicine = medicine;
    this.stockForm = {
      stock: 0,
      action: 'set'
    };
    this.showStockModal = true;
  }

  closeStockModal(): void {
    this.showStockModal = false;
    this.currentMedicine = null;
    this.stockForm = {
      stock: 0,
      action: 'set'
    };
  }

  openBulkStockModal(): void {
    this.bulkStockForm = {
      stock: 0,
      action: 'add'
    };
    this.showBulkStockModal = true;
  }

  closeBulkStockModal(): void {
    this.showBulkStockModal = false;
    this.bulkStockForm = {
      stock: 0,
      action: 'add'
    };
  }

  openBulkStatusModal(): void {
    this.bulkStatusForm = {
      availability: true
    };
    this.showBulkStatusModal = true;
  }

  closeBulkStatusModal(): void {
    this.showBulkStatusModal = false;
    this.bulkStatusForm = {
      availability: true
    };
  }

  applyClientSideFilters(): void {
    let filtered = [...this.medicines];

    if (this.selectedStatus === 'expiring') {
      filtered = filtered.filter(medicine => this.getDaysUntilExpiry(medicine) <= 30);
    }

    this.filteredMedicines = filtered;
  }

  searchMedicines(): void {
    this.loadMedicines();
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.loadMedicines();
  }

  applyFilters(): void {
    this.loadMedicines();
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.selectedCategory = '';
    this.selectedStatus = '';
    this.loadMedicines();
  }

  sortBy(column: string): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.loadMedicines();
  }

  toggleSelectAll(): void {
    if (this.selectAll) {
      this.filteredMedicines.forEach(medicine => {
        this.selectedMedicines.add(medicine.MCode);
      });
    } else {
      this.selectedMedicines.clear();
    }
  }

  toggleSelectMedicine(medicine: any): void {
    if (this.selectedMedicines.has(medicine.MCode)) {
      this.selectedMedicines.delete(medicine.MCode);
    } else {
      this.selectedMedicines.add(medicine.MCode);
    }
    this.updateSelectAllState();
  }

  updateSelectAllState(): void {
    this.selectAll = this.filteredMedicines.length > 0 && 
      this.filteredMedicines.every(m => this.selectedMedicines.has(m.MCode));
  }

  clearSelection(): void {
    this.selectedMedicines.clear();
    this.selectAll = false;
  }

  updateCategoryStats(categories: any[]): void {
    const total = categories.reduce((sum, cat) => sum + cat.count, 0);
    
    this.categoryStats = categories.map((cat, index) => ({
      name: cat.MCategory,
      count: cat.count,
      percentage: total > 0 ? Math.round((cat.count / total) * 100) : 0,
      color: this.categoryColors[index % this.categoryColors.length]
    }));
  }

  refreshData(): void {
    this.loadMedicines();
    this.loadStats();
    this.loadCategories();
  }

  restockLowStock(): void {
    this.selectedStatus = 'low-stock';
    this.applyFilters();
  }

  checkExpiring(): void {
    this.selectedStatus = 'expiring';
    this.applyFilters();
  }

  refreshCategories(): void {
    this.loadCategories();
    this.loadStats();
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  formatNumber(num: number): string {
    return num.toLocaleString('en-US');
  }

  formatDate(dateString: string | null | undefined): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getStockClass(stock: number): string {
    if (stock === 0) return 'critical';
    if (stock <= 5) return 'low';
    if (stock <= 20) return 'medium';
    return 'high';
  }

  getStatusClass(medicine: any): string {
    if (medicine.MStock === 0) return 'out-of-stock';
    if (medicine.MStock <= 5) return 'low-stock';
    if (this.getDaysUntilExpiry(medicine) <= 30) return 'expiring';
    return 'in-stock';
  }

  getStatusText(medicine: any): string {
    if (medicine.MStock === 0) return 'Out of Stock';
    if (medicine.MStock <= 5) return 'Low Stock';
    if (this.getDaysUntilExpiry(medicine) <= 30) return 'Expiring Soon';
    return 'In Stock';
  }

  isExpiringSoon(medicine: any): boolean {
    return this.getDaysUntilExpiry(medicine) <= 30;
  }

  getDaysUntilExpiry(medicine: any): number {
    if (!medicine.MEnd_Validation) return Infinity;
    const expiryDate = new Date(medicine.MEnd_Validation);
    const today = new Date();
    const diffTime = expiryDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  addNewMedicine(): void {
    this.openAddModal();
  }

  editMedicine(medicine: any): void {
    this.openEditModal(medicine);
  }

  viewMedicine(medicine: any): void {
    this.openViewModal(medicine);
  }

  updateStock(medicine: any): void {
    this.openStockModal(medicine);
  }

  bulkUpdateStock(): void {
    this.openBulkStockModal();
  }

  bulkChangeStatus(): void {
    this.openBulkStatusModal();
  }
}