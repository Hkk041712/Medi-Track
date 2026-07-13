import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map } from 'rxjs';
import { Router } from '@angular/router';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  role_name: string;
  created_at?: string;
  email_verified_at?: string | null;
}

@Component({
  selector: 'app-manage-user-role',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './manage-user-role.component.html',
  styleUrls: ['./manage-user-role.component.css']
})
export class ManageUserRoleComponent implements OnInit {
  users: User[] = [];
  filteredUsers: User[] = [];
  
  searchTerm: string = '';
  roleFilter: string = 'all';
  isUpdating: { [key: number]: boolean } = {};

  loading: boolean = false;
  showConfirmModal: boolean = false;
  selectedUser: User | null = null;
  selectedRole: string = '';
  notification: { type: 'success' | 'error'; message: string } | null = null;

  private apiUrl = 'http://localhost:8000/api';

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

ngOnInit(): void {
  this.migrateUserData();
  this.checkAuth();
  this.loadUsers();
}

private migrateUserData(): void {
  const oldUser = localStorage.getItem('user');
  const newUser = localStorage.getItem('currentUser');
  
  if (oldUser && !newUser) {
    localStorage.setItem('currentUser', oldUser);
    console.log('Migrated user data from "user" to "currentUser"');
  }
}

checkAuth(): void {
  const token = localStorage.getItem('token');
  const currentUser = this.getCurrentUser();
  
  console.log('Auth Check:', {
    tokenExists: !!token,
    userExists: !!currentUser
  });
  
  if (!token || !currentUser) {
    console.log('No token or user found, redirecting to login...');
    this.showNotification('error', 'Please login to continue');
    setTimeout(() => this.router.navigate(['/login']), 2000);
    return;
  }
  
  console.log('Current user:', currentUser);
  
  if (currentUser.role !== '1' && currentUser.role !== 'admin') {
    console.log('User is not admin, redirecting...');
    this.showNotification('error', 'Access denied. Admin only.');
    setTimeout(() => this.router.navigate(['/']), 2000);
  }
}

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    console.log('Using token:', token ? `${token.substring(0, 20)}...` : 'No token');
    
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    });
  }

  loadUsers(): void {
    this.loading = true;
    
    const token = localStorage.getItem('token');
    if (!token) {
      this.showNotification('error', 'No authentication token found');
      this.loading = false;
      setTimeout(() => this.router.navigate(['/login']), 2000);
      return;
    }
    
    console.log('Loading users with filters:', { search: this.searchTerm, role: this.roleFilter });
    
    this.getUsers(this.searchTerm, this.roleFilter).subscribe({
      next: (response: any) => {
        console.log('Raw API Response:', response);
        
        if (response && response.success === true) {
          this.users = response.data || [];
          this.filteredUsers = this.users;
          console.log('Users loaded successfully:', this.users.length);
        } else if (Array.isArray(response)) {
          this.users = response;
          this.filteredUsers = this.users;
          console.log('Users loaded as array:', this.users.length);
        } else if (response && response.data && Array.isArray(response.data)) {
          this.users = response.data;
          this.filteredUsers = this.users;
          console.log('Users loaded from data property:', this.users.length);
        } else {
          console.error('Unexpected response format:', response);
          this.showNotification('error', 'Invalid response format from server');
          this.users = [];
          this.filteredUsers = [];
        }
        
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('Error loading users - Full error:', error);
        
        if (error.status === 0) {
          this.showNotification('error', 'Cannot connect to server. Please check if backend is running.');
          console.error('Network error - backend might be down or CORS issue');
        } else if (error.status === 401) {
          this.showNotification('error', 'Session expired. Please login again.');
          localStorage.removeItem('token');
          localStorage.removeItem('currentUser');
          setTimeout(() => this.router.navigate(['/login']), 2000);
        } else if (error.status === 403) {
          this.showNotification('error', 'Access denied. Admin privileges required.');
        } else if (error.status === 404) {
          this.showNotification('error', 'API endpoint not found. Please check the URL.');
          console.error('URL that returned 404:', error.url);
          
          this.tryAlternativeUrl();
        } else if (error.status === 500) {
          this.showNotification('error', 'Server error. Please try again later.');
          if (error.error && error.error.message) {
            console.error('Server error message:', error.error.message);
          }
        } else {
          this.showNotification('error', `Error ${error.status}: ${error.statusText || 'Unknown error'}`);
        }
        
        this.loading = false;
      }
    });
  }

  private tryAlternativeUrl(): void {
    console.log('Trying alternative URL...');
    
    const alternativeUrl = `${this.apiUrl}/users`;
    const headers = this.getAuthHeaders();
    
    this.http.get<any>(alternativeUrl, { headers }).subscribe({
      next: (response) => {
        console.log('Alternative URL succeeded:', response);
        if (response && response.data) {
          this.users = response.data;
          this.filteredUsers = this.users;
          this.showNotification('success', 'Connected using alternative URL');
        }
      },
      error: (error) => {
        console.error('Alternative URL also failed:', error);
      }
    });
  }

  private getUsers(search: string = '', role: string = 'all'): Observable<any> {
    let url = `${this.apiUrl}/admin/users`;
    const params: string[] = [];
    
    if (search) {
      params.push(`search=${encodeURIComponent(search)}`);
    }
    if (role && role !== 'all') {
      params.push(`role=${role}`);
    }
    
    if (params.length > 0) {
      url += '?' + params.join('&');
    }
    
    console.log('Making request to:', url);
    
    const headers = this.getAuthHeaders();
    
    return this.http.get<any>(url, { headers }).pipe(
      catchError((error) => {
        console.error('HTTP request failed:', error);
        throw error;
      })
    );
  }

  private updateUserRole(userId: number, role: string): Observable<any> {
    const url = `${this.apiUrl}/admin/users/${userId}/role`;
    console.log('Updating role at:', url, 'with role:', role);
    
    const headers = this.getAuthHeaders();
    
    return this.http.put<any>(url, { role }, { headers }).pipe(
      catchError((error) => {
        console.error('Role update HTTP request failed:', error);
        throw error;
      })
    );
  }

  applyFilters(): void {
    console.log('Applying filters:', { search: this.searchTerm, role: this.roleFilter });
    this.loadUsers();
  }

  resetFilters(): void {
    console.log('Resetting filters');
    this.searchTerm = '';
    this.roleFilter = 'all';
    this.loadUsers();
  }

  openRoleModal(user: User): void {
    console.log('Opening role modal for user:', user);
    this.selectedUser = user;
    this.selectedRole = user.role;
    this.showConfirmModal = true;
  }

  closeModal(): void {
    this.showConfirmModal = false;
    this.selectedUser = null;
    this.selectedRole = '';
  }

  confirmRoleChange(): void {
    if (!this.selectedUser || !this.selectedRole) {
      console.log('Cannot confirm: missing user or role');
      return;
    }

    console.log('Confirming role change:', {
      userId: this.selectedUser.id,
      currentRole: this.selectedUser.role,
      newRole: this.selectedRole
    });

    const userId = this.selectedUser.id;
    this.isUpdating[userId] = true;

    this.updateUserRole(userId, this.selectedRole).subscribe({
      next: (response) => {
        console.log('Role update response:', response);
        
        if (response && response.success) {
          const index = this.users.findIndex(u => u.id === userId);
          if (index !== -1) {
            this.users[index] = response.data;
            this.filteredUsers[index] = response.data;
          }
          this.showNotification('success', `User role updated successfully to ${this.getRoleName(this.selectedRole!)}`);
          this.closeModal();
        } else if (response && response.data) {
          const index = this.users.findIndex(u => u.id === userId);
          if (index !== -1) {
            this.users[index] = response.data;
            this.filteredUsers[index] = response.data;
          }
          this.showNotification('success', `User role updated successfully`);
          this.closeModal();
        } else {
          this.showNotification('error', 'Unexpected response from server');
        }
        
        this.isUpdating[userId] = false;
      },
      error: (error) => {
        console.error('Error updating role:', error);
        let errorMsg = 'Failed to update user role';
        
        if (error.error && error.error.message) {
          errorMsg = error.error.message;
        } else if (error.message) {
          errorMsg = error.message;
        } else if (error.status === 401) {
          errorMsg = 'Session expired. Please login again.';
          setTimeout(() => this.router.navigate(['/login']), 2000);
        } else if (error.status === 403) {
          errorMsg = 'You cannot change your own role';
        }
        
        this.showNotification('error', errorMsg);
        this.isUpdating[userId] = false;
        this.closeModal();
      }
    });
  }

  showNotification(type: 'success' | 'error', message: string): void {
    console.log(`Notification [${type}]:`, message);
    this.notification = { type, message };
    setTimeout(() => {
      this.notification = null;
    }, 5000);
  }

  getRoleBadgeClass(role: string): string {
    return role === '1' ? 'role-badge role-admin' : 'role-badge role-customer';
  }

  getRoleName(role: string): string {
    return role === '1' ? 'Admin' : 'Customer';
  }

  getRoleIcon(role: string): string {
    return role === '1' ? '👑' : '👤';
  }

  getInitials(name: string): string {
    if (!name) return '??';
    
    return name
      .split(' ')
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

private getCurrentUser(): any {
  let userStr = localStorage.getItem('currentUser');
  
  if (!userStr) {
    userStr = localStorage.getItem('user');
    if (userStr) {
      localStorage.setItem('currentUser', userStr);
      console.log('Migrated user data from "user" to "currentUser"');
    }
  }
  
  if (!userStr) return null;
  
  try {
    return JSON.parse(userStr);
  } catch (e) {
    console.error('Error parsing user data:', e);
    return null;
  }
}

canEditUser(user: User): boolean {
  const currentUser = this.getCurrentUser();
  return currentUser ? currentUser.id !== user.id : true;
}

  refreshUsers(): void {
    console.log('Refreshing user list...');
    this.loadUsers();
  }

  debugLocalStorage(): void {
    console.log('LocalStorage contents:');
    console.log('token:', localStorage.getItem('token') ? 'exists' : 'missing');
    console.log('currentUser:', localStorage.getItem('currentUser'));
    
    try {
      const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
      console.log('Parsed user:', user);
    } catch (e) {
      console.error('Error parsing currentUser:', e);
    }
  }
}