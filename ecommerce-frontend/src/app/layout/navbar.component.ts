import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { CartService } from '../core/services/cart.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
      <div class="container">
        <a class="navbar-brand" routerLink="/">ShopEasy</a>

        <button class="navbar-toggler" type="button" (click)="open = !open" aria-label="Toggle navigation">
          <span class="navbar-toggler-icon"></span>
        </button>

        <div class="collapse navbar-collapse" [class.show]="open">
          <ul class="navbar-nav me-auto">
            <li class="nav-item">
              <a class="nav-link" routerLink="/products" routerLinkActive="active" (click)="open = false">Products</a>
            </li>
            @if (auth.isAdmin()) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/admin" routerLinkActive="active" (click)="open = false">Admin</a>
              </li>
            }
          </ul>

          <ul class="navbar-nav align-items-lg-center">
            @if (auth.isCustomer()) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/cart" routerLinkActive="active" (click)="open = false">
                  Cart
                  @if (cart.count() > 0) {
                    <span class="badge rounded-pill text-bg-warning ms-1">{{ cart.count() }}</span>
                  }
                </a>
              </li>
              <li class="nav-item">
                <a class="nav-link" routerLink="/orders" routerLinkActive="active" (click)="open = false">Orders</a>
              </li>
            }
            @if (auth.isLoggedIn()) {
              <li class="nav-item"><span class="navbar-text me-lg-3">Hi, {{ auth.name() }}</span></li>
              <li class="nav-item">
                <button class="btn btn-outline-light btn-sm" (click)="logout()">Logout</button>
              </li>
            } @else {
              <li class="nav-item">
                <a class="nav-link" routerLink="/login" routerLinkActive="active" (click)="open = false">Login</a>
              </li>
              <li class="nav-item">
                <a class="nav-link" routerLink="/register" routerLinkActive="active" (click)="open = false">Register</a>
              </li>
            }
          </ul>
        </div>
      </div>
    </nav>`
})
export class NavbarComponent {
  auth = inject(AuthService);
  cart = inject(CartService);
  private router = inject(Router);
  open = false;

  logout(): void {
    this.open = false;
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}