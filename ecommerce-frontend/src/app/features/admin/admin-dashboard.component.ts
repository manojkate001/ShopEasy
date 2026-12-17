import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <h2 class="mb-3">Admin Panel</h2>
    <ul class="nav nav-pills mb-4">
      <li class="nav-item"><a class="nav-link" routerLink="/admin/products" routerLinkActive="active">Products</a></li>
      <li class="nav-item"><a class="nav-link" routerLink="/admin/categories" routerLinkActive="active">Categories</a></li>
      <li class="nav-item"><a class="nav-link" routerLink="/admin/orders" routerLinkActive="active">Orders</a></li>
    </ul>
    <router-outlet />`
})
export class AdminDashboardComponent {}