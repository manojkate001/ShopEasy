import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { CartService } from '../../core/services/cart.service';
import { Cart, CartItem } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <h2 class="mb-3">Your Cart</h2>

    @if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    }

    @if (cart(); as c) {
      @if (c.items.length === 0) {
        <div class="text-center py-5">
          <p class="lead">Your cart is empty.</p>
          <a class="btn btn-primary" routerLink="/products">Browse products</a>
        </div>
      } @else {
        <div class="row g-4">
          <div class="col-lg-8">
            <div class="table-responsive">
              <table class="table align-middle">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th class="text-end">Price</th>
                    <th class="text-center">Quantity</th>
                    <th class="text-end">Subtotal</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of c.items; track item.itemId) {
                    <tr>
                      <td>
                        <div class="d-flex align-items-center gap-3">
                          @if (item.imageUrl) {
                            <img [src]="item.imageUrl" [alt]="item.productName" width="64" height="64"
                                 class="rounded" style="object-fit: cover"
                                 (error)="$any($event.target).style.display = 'none'">
                          }
                          <span>{{ item.productName }}</span>
                        </div>
                      </td>
                      <td class="text-end">{{ item.price | currency:'INR' }}</td>
                      <td class="text-center">
                        <div class="btn-group btn-group-sm" role="group" aria-label="Change quantity">
                          <button class="btn btn-outline-secondary"
                                  [disabled]="busy() || item.quantity <= 1"
                                  (click)="setQty(item, item.quantity - 1)">−</button>
                          <span class="btn btn-light disabled px-3">{{ item.quantity }}</span>
                          <button class="btn btn-outline-secondary"
                                  [disabled]="busy()"
                                  (click)="setQty(item, item.quantity + 1)">+</button>
                        </div>
                      </td>
                      <td class="text-end">{{ item.subtotal | currency:'INR' }}</td>
                      <td class="text-end">
                        <button class="btn btn-sm btn-outline-danger" [disabled]="busy()"
                                (click)="remove(item)">Remove</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <button class="btn btn-link text-danger px-0" [disabled]="busy()" (click)="clear()">
              Clear cart
            </button>
          </div>

          <div class="col-lg-4">
            <div class="card shadow-sm">
              <div class="card-body">
                <h5 class="card-title">Order summary</h5>
                <div class="d-flex justify-content-between">
                  <span>Items</span><span>{{ c.totalItems }}</span>
                </div>
                <div class="d-flex justify-content-between fs-5 fw-bold mt-2">
                  <span>Total</span><span>{{ c.totalAmount | currency:'INR' }}</span>
                </div>
                <p class="text-muted small mt-2">
                  Final prices and stock are confirmed when you place the order.
                </p>
                <a class="btn btn-success w-100" routerLink="/checkout">Proceed to checkout</a>
                <a class="btn btn-link w-100 mt-1" routerLink="/products">Continue shopping</a>
              </div>
            </div>
          </div>
        </div>
      }
    } @else if (loading()) {
      <p class="text-muted">Loading your cart...</p>
    }
  `
})
export class CartComponent {
  private cartApi = inject(CartService);
  cart = this.cartApi.cart;

  loading = signal(true);
  busy = signal(false);
  error = signal('');

  constructor() {
    this.cartApi.refresh().subscribe({
      next: () => this.loading.set(false),
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); }
    });
  }

  setQty(item: CartItem, qty: number): void {
    this.run(this.cartApi.update(item.itemId, qty));
  }

  remove(item: CartItem): void {
    this.run(this.cartApi.remove(item.itemId));
  }

  clear(): void {
    if (confirm('Remove all items from your cart?')) {
      this.run(this.cartApi.clear());
    }
  }

  private run(request: Observable<Cart>): void {
    this.busy.set(true);
    this.error.set('');
    request.subscribe({
      next: () => this.busy.set(false),
      error: err => { this.error.set(apiErrorMessage(err)); this.busy.set(false); }
    });
  }
}