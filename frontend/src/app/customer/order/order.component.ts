import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';

interface Medicine {
  MCode: string;
  MName: string;
  MCategory: string;
  MPrice: number;
  MStock: number;
  MAvailability: boolean;
}

interface SelectedMedicine {
  medicine: Medicine;
  quantity: number;
}

interface OrderItem {
  id?: number;
  medicine_code: string;
  medicine_name: string;
  price: number;
  quantity: number;
  total: number;
}

interface Order {
  id: number;
  order_number: string;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shipping_address?: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

interface TrackingInfo {
  order_number: string;
  status: string;
  status_text: string;
  created_at: string;
  shipping_address: string;
  estimated_delivery: string;
  tracking_history?: TrackingHistoryItem[];
}

interface TrackingHistoryItem {
  date: string;
  status: string;
  description: string;
  location?: string;
}

@Component({
  selector: 'app-order',
  imports: [CommonModule, RouterModule, FormsModule, HttpClientModule],
  templateUrl: './order.component.html',
  styleUrl: './order.component.css'
})
export class OrderComponent implements OnInit {
  shippingAddress: string = '';
  totalOrders: number = 0;
  pendingOrders: number = 0;
  completedOrders: number = 0;
  totalSpent: number = 0;
  
  orders: Order[] = [];
  filteredOrders: Order[] = [];
  selectedOrder: Order | null = null;
  
  isLoading: boolean = true;
  errorMessage: string = '';
  
  showNewOrder: boolean = false;
  searchTerm: string = '';
  medicines: Medicine[] = [];
  filteredMedicines: Medicine[] = [];
  selectedMedicines: SelectedMedicine[] = [];
  isPlacingOrder: boolean = false;
  shippingCost: number = 5.00;
  taxRate: number = 0.10;
  trackingInfo: TrackingInfo | null = null;
  showTrackingModal: boolean = false;
  
  private apiBaseUrl = 'http://localhost:8000/api';
  
  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.isLoading = true;
    
    setTimeout(() => {
      if (!this.isLoggedIn()) {
        this.isLoading = false;
        this.errorMessage = 'Please login to access your orders.';
        return;
      }
      
      this.loadOrders();
      this.loadMedicines();
    }, 100);
  }

  loadOrderStatisticsData() {
    const headers = this.getAuthHeaders();
    
    if (!headers) {
      return;
    }
    
    this.http.get<any>(`${this.apiBaseUrl}/orders/statistics`, { headers }).subscribe({
      next: (response) => {
        if (response.success && response.statistics) {
          this.totalOrders = response.statistics.total_orders || 0;
          this.pendingOrders = response.statistics.pending_orders || 0;
          this.completedOrders = response.statistics.completed_orders || 0;
          this.totalSpent = response.statistics.total_spent || 0;
        }
        this.isLoading = false;
      },
      error: (error) => {
        this.calculateStatsFromOrders();
        this.isLoading = false;
      }
    });
  }

  private isLoggedIn(): boolean {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('currentUser');
    return !!(token && user);
  }

  private getAuthHeaders(): HttpHeaders | null {
    const token = localStorage.getItem('token');
    
    if (!token) {
      return null;
    }
    
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    });
  }

  loadMedicines() {
    this.http.get<any>(`${this.apiBaseUrl}/medicines`).subscribe({
      next: (response) => {
        if (response.success && response.medicines) {
          this.medicines = response.medicines;
          this.filteredMedicines = [...this.medicines];
        }
      },
      error: (error) => {
      }
    });
  }

  filterMedicines() {
    if (!this.searchTerm.trim()) {
      this.filteredMedicines = [...this.medicines];
      return;
    }
    
    const term = this.searchTerm.toLowerCase();
    this.filteredMedicines = this.medicines.filter(medicine =>
      medicine.MName.toLowerCase().includes(term) ||
      medicine.MCategory.toLowerCase().includes(term) ||
      medicine.MCode.toLowerCase().includes(term)
    );
  }

  addMedicineToOrder(medicine: Medicine) {
    if (!medicine.MAvailability || medicine.MStock <= 0) {
      alert(`${medicine.MName} is out of stock!`);
      return;
    }
    
    const existingItem = this.selectedMedicines.find(item => 
      item.medicine.MCode === medicine.MCode
    );
    
    if (existingItem) {
      if (existingItem.quantity < medicine.MStock) {
        existingItem.quantity++;
      } else {
        alert(`Maximum available stock for ${medicine.MName} is ${medicine.MStock}`);
      }
    } else {
      this.selectedMedicines.push({
        medicine: medicine,
        quantity: 1
      });
    }
  }

  removeMedicine(medicine: Medicine) {
    this.selectedMedicines = this.selectedMedicines.filter(
      item => item.medicine.MCode !== medicine.MCode
    );
  }

  increaseQuantity(item: SelectedMedicine) {
    if (item.quantity < item.medicine.MStock) {
      item.quantity++;
    } else {
      alert(`Maximum available stock for ${item.medicine.MName} is ${item.medicine.MStock}`);
    }
  }

  decreaseQuantity(item: SelectedMedicine) {
    if (item.quantity > 1) {
      item.quantity--;
    } else {
      this.removeMedicine(item.medicine);
    }
  }

  isMedicineSelected(medicine: Medicine): boolean {
    return this.selectedMedicines.some(item => 
      item.medicine.MCode === medicine.MCode
    );
  }

  getStockStatusClass(medicine: Medicine): string {
    if (!medicine.MAvailability) return 'out-of-stock';
    if (medicine.MStock === 0) return 'out-of-stock';
    if (medicine.MStock <= 50) return 'low-stock';
    return 'in-stock';
  }

  getStockStatusText(medicine: Medicine): string {
    if (!medicine.MAvailability) return 'Not Available';
    if (medicine.MStock === 0) return 'Out of Stock';
    if (medicine.MStock <= 50) return `Low Stock (${medicine.MStock})`;
    return `In Stock (${medicine.MStock})`;
  }

  get subtotal(): number {
    const subtotal = this.selectedMedicines.reduce((sum, item) => 
      sum + (item.medicine.MPrice * item.quantity), 0
    );
    return subtotal;
  }

  get tax(): number {
    return this.subtotal * this.taxRate;
  }

  get grandTotal(): number {
    return this.subtotal + this.shippingCost + this.tax;
  }

  clearOrder() {
    if (this.selectedMedicines.length > 0) {
      if (confirm('Are you sure you want to clear your order?')) {
        this.selectedMedicines = [];
      }
    }
  }

  placeOrder() {
    if (this.selectedMedicines.length === 0) {
      alert('Please add medicines to your order first!');
      return;
    }

    if (!this.isLoggedIn()) {
      alert('Please login to place an order.');
      return;
    }

    this.isPlacingOrder = true;
    
    const orderData = {
      items: this.selectedMedicines.map(item => ({
        medicine_code: item.medicine.MCode,
        quantity: item.quantity
      })),
      shipping_address: this.shippingAddress || '123 Main St, City, Country'
    };

    const headers = this.getAuthHeaders();
    
    if (!headers) {
      this.isPlacingOrder = false;
      alert('Authentication error. Please login again.');
      return;
    }
    
    this.http.post<any>(`${this.apiBaseUrl}/orders`, orderData, { headers }).subscribe({
      next: (response) => {
        this.isPlacingOrder = false;
        if (response.success) {
          alert(`Order placed successfully!\nOrder Number: ${response.order_number}\nTotal: $${response.total.toFixed(2)}`);
          this.selectedMedicines = [];
          this.showOrderHistory();
          this.loadOrders();
        } else {
          alert('Failed to place order: ' + response.message);
        }
      },
      error: (error) => {
        this.isPlacingOrder = false;
        
        if (error.status === 400 || error.status === 422) {
          const errorMsg = error.error?.message || 'Please check your order items';
          alert('Order validation error: ' + errorMsg);
        } else if (error.status === 401) {
          this.handleUnauthorizedError();
        } else if (error.status === 500) {
          alert('Server error: ' + (error.error?.message || 'Please try again later'));
        } else {
          alert('Error placing order. Please try again.');
        }
      }
    });
  }

  loadOrders() {
    this.isLoading = true;
    this.errorMessage = '';
    
    const headers = this.getAuthHeaders();
    
    if (!headers) {
      this.isLoading = false;
      this.errorMessage = 'Please login to view your orders.';
      return;
    }

    this.http.get<any>(`${this.apiBaseUrl}/orders`, { headers }).subscribe({
      next: (response) => {
        if (response.success) {
          this.orders = response.orders;
          this.filteredOrders = [...this.orders];
          this.calculateStats();
          this.errorMessage = '';
        }
        
        this.loadOrderStatisticsData();
      },
      error: (error) => {
        this.isLoading = false;
        
        if (error.status === 401) {
          this.errorMessage = 'Session expired. Please login again.';
          this.handleUnauthorizedError();
        } else if (error.status === 0) {
          this.errorMessage = 'Network error. Please check your connection.';
        } else {
          this.errorMessage = 'Failed to load orders. Please try again.';
        }
      }
    });
  }

  loadOrderStatistics() {
    const headers = this.getAuthHeaders();
    
    if (!headers) {
      return;
    }
    
    this.http.get<any>(`${this.apiBaseUrl}/orders/statistics`, { headers }).subscribe({
      next: (response) => {
        if (response.success && response.statistics) {
          this.totalOrders = response.statistics.total_orders || 0;
          this.pendingOrders = response.statistics.pending_orders || 0;
          this.completedOrders = response.statistics.completed_orders || 0;
          this.totalSpent = response.statistics.total_spent || 0;
        }
      },
      error: (error) => {
        this.calculateStatsFromOrders();
      }
    });
  }

  calculateStatsFromOrders() {
    this.totalOrders = this.orders.length;
    this.pendingOrders = this.orders.filter(order => order.status === 'pending').length;
    this.completedOrders = this.orders.filter(order => 
      order.status === 'shipped' || order.status === 'delivered'
    ).length;
    this.totalSpent = this.orders
      .filter(order => order.status === 'shipped' || order.status === 'delivered')
      .reduce((sum, order) => sum + order.total, 0);
  }

  calculateStats() {
    this.totalOrders = this.orders.length;
    this.pendingOrders = this.orders.filter(order => order.status === 'pending').length;
    this.completedOrders = this.orders.filter(order => 
      order.status === 'shipped' || order.status === 'delivered'
    ).length;
    this.totalSpent = this.orders
      .filter(order => order.status === 'shipped' || order.status === 'delivered')
      .reduce((sum, order) => sum + order.total, 0);
  }

  filterOrders(event: any) {
    const filter = event.target.value;
    if (filter === 'all') {
      this.filteredOrders = [...this.orders];
    } else {
      let actualStatuses: string[] = [filter];
      
      if (filter === 'delivered') {
        actualStatuses = ['shipped', 'delivered', 'completed'];
      } else if (filter === 'pending') {
        actualStatuses = ['pending'];
      } else if (filter === 'processing') {
        actualStatuses = ['processing'];
      } else if (filter === 'cancelled') {
        actualStatuses = ['cancelled'];
      }
      
      this.filteredOrders = this.orders.filter(order => 
        actualStatuses.includes(order.status.toLowerCase())
      );
    }
  }

  searchOrders(event: any) {
    const searchTerm = event.target.value.toLowerCase().trim();
    if (!searchTerm) {
      this.filteredOrders = [...this.orders];
      return;
    }
    
    this.filteredOrders = this.orders.filter(order =>
      order.order_number.toLowerCase().includes(searchTerm) ||
      order.status.toLowerCase().includes(searchTerm)
    );
  }

  viewOrderDetails(order: Order) {
    const headers = this.getAuthHeaders();
    
    if (!headers) {
      alert('Please login to view order details.');
      return;
    }
    
    this.http.get<any>(`${this.apiBaseUrl}/orders/${order.id}`, { headers }).subscribe({
      next: (response) => {
        if (response.success) {
          this.selectedOrder = response.order;
          this.showOrderDetailsModal();
        }
      },
      error: (error) => {
        alert('Failed to load order details.');
      }
    });
  }

  trackOrder(order: Order) {
    const headers = this.getAuthHeaders();
    
    if (!headers) {
      alert('Please login to track your order.');
      return;
    }
    
    this.isLoading = true;
    
    this.http.get<any>(`${this.apiBaseUrl}/orders/${order.id}/track`, { headers }).subscribe({
      next: (response) => {
        this.isLoading = false;
        
        if (response.success) {
          this.trackingInfo = response.order;
          this.generateTrackingHistory(response.order);
          this.showTrackingModal = true;
        } else {
          alert('Unable to track order: ' + response.message);
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.showMockTracking(order);
      }
    });
  }

  generateTrackingHistory(order: any) {
    const orderDate = new Date(order.created_at);
    const estimatedDate = new Date(order.estimated_delivery);
    
    const history: TrackingHistoryItem[] = [
      {
        date: orderDate.toISOString(),
        status: 'pending',
        description: 'Order placed and confirmed',
        location: 'Online'
      }
    ];
    
    if (order.status !== 'pending') {
      const processingDate = new Date(orderDate);
      processingDate.setDate(processingDate.getDate() + 1);
      history.push({
        date: processingDate.toISOString(),
        status: 'processing',
        description: 'Order is being processed',
        location: 'Pharmacy'
      });
    }
    
    if (order.status === 'shipped' || order.status === 'delivered') {
      const shippedDate = new Date(orderDate);
      shippedDate.setDate(shippedDate.getDate() + 2);
      history.push({
        date: shippedDate.toISOString(),
        status: 'shipped',
        description: 'Order has been shipped',
        location: 'Distribution Center'
      });
    }
    
    if (order.status === 'delivered') {
      history.push({
        date: estimatedDate.toISOString(),
        status: 'delivered',
        description: 'Order delivered successfully',
        location: order.shipping_address
      });
    }
    
    this.trackingInfo = {
      ...order,
      tracking_history: history
    };
  }

  showMockTracking(order: Order) {
    const orderDate = new Date(order.created_at);
    const estimatedDate = new Date(orderDate);
    estimatedDate.setDate(estimatedDate.getDate() + 5);
    
    const mockTrackingInfo: TrackingInfo = {
      order_number: order.order_number,
      status: order.status,
      status_text: this.getStatusText(order.status),
      created_at: order.created_at,
      shipping_address: order.shipping_address || '123 Main St, City, Country',
      estimated_delivery: estimatedDate.toISOString().split('T')[0],
      tracking_history: [
        {
          date: order.created_at,
          status: 'pending',
          description: 'Order placed and confirmed',
          location: 'Online'
        },
        {
          date: new Date(orderDate.setDate(orderDate.getDate() + 1)).toISOString(),
          status: 'processing',
          description: 'Order is being prepared',
          location: 'Pharmacy'
        }
      ]
    };
    
    if (order.status === 'shipped' || order.status === 'delivered') {
      mockTrackingInfo.tracking_history?.push({
        date: new Date(orderDate.setDate(orderDate.getDate() + 2)).toISOString(),
        status: 'shipped',
        description: 'Order has been shipped',
        location: 'Distribution Center'
      });
    }
    
    if (order.status === 'delivered') {
      mockTrackingInfo.tracking_history?.push({
        date: estimatedDate.toISOString().split('T')[0],
        status: 'delivered',
        description: 'Order delivered successfully',
        location: order.shipping_address || 'Customer address'
      });
    }
    
    this.trackingInfo = mockTrackingInfo;
    this.showTrackingModal = true;
  }

  closeTrackingModal() {
    this.showTrackingModal = false;
    this.trackingInfo = null;
  }

  getStatusIcon(status: string): string {
    switch(status.toLowerCase()) {
      case 'pending': return 'fa-clock';
      case 'processing': return 'fa-cogs';
      case 'shipped': return 'fa-truck';
      case 'delivered': return 'fa-check-circle';
      case 'cancelled': return 'fa-times-circle';
      default: return 'fa-circle';
    }
  }

  getStatusColor(status: string): string {
    switch(status.toLowerCase()) {
      case 'pending': return '#f39c12';
      case 'processing': return '#3498db';
      case 'shipped': return '#9b59b6';
      case 'delivered': return '#2ecc71';
      case 'cancelled': return '#e74c3c';
      default: return '#95a5a6';
    }
  }

  getCurrentStatusIndex(status: string): number {
    const statusOrder = ['pending', 'processing', 'shipped', 'delivered'];
    const index = statusOrder.indexOf(status.toLowerCase());
    return index >= 0 ? index : -1;
  }

  getProgressPercentage(status: string): number {
    const statusOrder = ['pending', 'processing', 'shipped', 'delivered'];
    const index = statusOrder.indexOf(status.toLowerCase());
    if (index === -1) return 0;
    return ((index + 1) / statusOrder.length) * 100;
  }

  cancelOrder(order: Order) {
    if (!confirm(`Are you sure you want to cancel order ${order.order_number}?`)) {
      return;
    }

    const headers = this.getAuthHeaders();
    
    if (!headers) {
      alert('Please login to cancel your order.');
      return;
    }
    
    this.http.post<any>(`${this.apiBaseUrl}/orders/${order.id}/cancel`, {}, { headers }).subscribe({
      next: (response) => {
        if (response.success) {
          alert(`Order ${order.order_number} has been cancelled.`);
          order.status = 'cancelled';
          this.calculateStats();
          this.filterOrders({ target: { value: 'all' } });
        } else {
          alert('Failed to cancel order: ' + response.message);
        }
      },
      error: (error) => {
        alert('Error cancelling order. Please try again.');
      }
    });
  }

  showNewOrderSection() {
    this.showNewOrder = true;
    this.loadMedicines();
  }

  showOrderHistory() {
    this.showNewOrder = false;
    this.loadOrders();
  }

  showOrderDetailsModal() {

  }

  showTrackingModalOld(order: Order, timeline: any[]) {

  }

  closeModal() {
    this.selectedOrder = null;
  }

  formatPrice(price: number): string {
    if (!price && price !== 0) return '$0.00';
    return `$${parseFloat(price.toString()).toFixed(2)}`;
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getItemCount(order: Order): number {
    return order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  }

  getStatusClass(status: string): string {
    const lowerStatus = status.toLowerCase();
    
    if (lowerStatus === 'completed' || lowerStatus === 'delivered' || lowerStatus === 'shipped') {
      return 'completed';
    }
    return lowerStatus;
  }

  getStatusText(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  private handleUnauthorizedError() {
    this.errorMessage = 'Session expired. Please login again.';
    
    setTimeout(() => {
      this.logout();
    }, 2000);
  }

  logout() {
    if (confirm('Are you sure you want to logout?')) {
      const token = localStorage.getItem('token');
      
      if (token) {
        const headers = new HttpHeaders({
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        });

        this.http.post<any>(`${this.apiBaseUrl}/logout`, {}, { headers }).subscribe({
          next: () => {
            this.clearLocalStorage();
          },
          error: () => {
            this.clearLocalStorage();
          }
        });
      } else {
        this.clearLocalStorage();
      }
    }
  }

  private clearLocalStorage() {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    window.location.href = '/login';
  }

  retryLoading() {
    this.isLoading = true;
    this.errorMessage = '';
    
    if (!this.isLoggedIn()) {
      this.isLoading = false;
      this.errorMessage = 'Please login to access your orders.';
      return;
    }
    
    this.loadOrders();
  }
}