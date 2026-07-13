import { Routes } from '@angular/router';
import { DashboardComponent } from './guest/dashboard/dashboard.component';
import { LoginComponent } from './login/login.component';
import { SignupComponent } from './signup/signup.component';
import { CustomerDashboardComponent } from './customer/customer-dashboard/customer-dashboard.component';
import { AdminDashboardComponent } from './admin/admin-dashboard/admin-dashboard.component';
import { OrderComponent } from './customer/order/order.component';
import { ManageUserRoleComponent } from './admin/manage-user-role/manage-user-role.component';
import { ManageMedicinesComponent } from './admin/manage-medicines/manage-medicines.component';
import { GenerateMonthlyReportsComponent } from './admin/generate-monthly-reports/generate-monthly-reports.component';
import { MedicineOrderStatsComponent } from './admin/medicine-order-stats/medicine-order-stats.component';
import { UserOrderStatsComponent } from './admin/user-order-stats/user-order-stats.component';


export const routes: Routes = [

  { 
    path: '', 
    redirectTo: '/guest/dashboard', 
    pathMatch: 'full' 
  },
  { 
    path: 'guest/dashboard', 
    component: DashboardComponent,
    title: 'Guest Dashboard'
  },
  { 
    path: 'login', 
    component: LoginComponent,
    title: 'Login'
  },
  { 
    path: 'signup', 
    component: SignupComponent,
    title: 'Sign Up'
  },
  { 
    path: 'customer', 
    children: [
      { 
        path: 'dashboard', 
        component: CustomerDashboardComponent,
        title: 'Customer Dashboard'
      },
      { 
        path: 'order', 
        component: OrderComponent,
        title: 'My Orders'
      },

      { 
        path: '', 
        redirectTo: 'dashboard', 
        pathMatch: 'full' 
      }
    ]
  },
  { 
    path: 'admin', 
    children: [
      { 
        path: 'dashboard', 
        component: AdminDashboardComponent,
        title: 'Admin Dashboard'
      },
      { 
        path: 'manage-user-role', 
        component: ManageUserRoleComponent,
        title: 'Manage User Roles'
      },
      { 
        path: 'user-order-stats', 
        component: UserOrderStatsComponent,
        title: 'User Order Statistics'
      },

      { 
        path: 'manage-medicines', 
        component: ManageMedicinesComponent,
        title: 'Manage Medicines'
      },
      { 
        path: 'generate-monthly-reports', 
        component: GenerateMonthlyReportsComponent,
        title: 'Generate Monthly Reports'
      },
      { 
        path: 'medicine-order-stats', 
        component: MedicineOrderStatsComponent,
        title: 'Medicine Order Statistics'
      },
      { 
        path: '', 
        redirectTo: 'dashboard', 
        pathMatch: 'full' 
      }
    ]
  },
  

  { path: 'customer-dashboard', redirectTo: '/customer/dashboard' },
  { path: 'admin-dashboard', redirectTo: '/admin/dashboard' },
  { path: 'manage-user-role', redirectTo: '/admin/manage-user-roles' },
  { path: 'user-order-stats', redirectTo: '/admin/user-order-stats' },

  { path: '**', redirectTo: '/guest/dashboard' }
];