import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { roleGuard, guestGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Home' },
  { path: 'products', title: 'Products',
    loadComponent: () => import('./features/products/product-list.component').then(m => m.ProductListComponent) },
  { path: 'cart', title: 'Cart', canActivate: [roleGuard('CUSTOMER')],
    loadComponent: () => import('./features/cart/cart.component').then(m => m.CartComponent) },
  { path: 'orders', title: 'My Orders', canActivate: [roleGuard('CUSTOMER')],
    loadComponent: () => import('./features/orders/order-list.component').then(m => m.OrderListComponent) },
  { path: 'login', title: 'Login', canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'register', title: 'Register', canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.component').then(m => m.RegisterComponent) },
  { path: 'admin', title: 'Admin', canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./features/admin/admin-dashboard.component').then(m => m.AdminDashboardComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'products' },
      { path: 'products', title: 'Manage products',
        loadComponent: () => import('./features/admin/admin-products.component').then(m => m.AdminProductsComponent) },
      { path: 'categories', title: 'Manage categories',
        loadComponent: () => import('./features/admin/admin-categories.component').then(m => m.AdminCategoriesComponent) },
      { path: 'orders', title: 'Manage orders',
        loadComponent: () => import('./features/admin/admin-orders.component').then(m => m.AdminOrdersComponent) }
    ]
  },
  { path: 'checkout', title: 'Checkout', canActivate: [roleGuard('CUSTOMER')],
    loadComponent: () => import('./features/checkout/checkout.component').then(m => m.CheckoutComponent) },
  { path: 'orders/:id', title: 'Order details', canActivate: [roleGuard('CUSTOMER')],
    loadComponent: () => import('./features/orders/order-detail.component').then(m => m.OrderDetailComponent) },
  { path: '**', title: 'Not found',
    loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent) }
];