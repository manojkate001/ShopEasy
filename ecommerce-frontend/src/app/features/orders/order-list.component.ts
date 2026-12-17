import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../core/services/order.service';
import { Order } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';
import { statusClass } from '../../core/utils/status';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe],
  template: `
    <h2 class="mb-3">My Orders</h2>

    @if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    }

    @if (orders(); as list) {
      @if (list.length === 0) {
        <div class="text-center py-5">
          <p class="lead">You haven't placed any orders yet.</p>
          <a class="btn btn-primary" routerLink="/products">Start shopping</a>
        </div>
      } @else {
        <div class="table-responsive">
          <table class="table align-middle">
            <thead>
              <tr><th>Order</th><th>Date</th><th>Items</th><th class="text-end">Total</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              @for (o of list; track o.id) {
                <tr>
                  <td>#{{ o.id }}</td>
                  <td>{{ o.createdAt | date:'medium' }}</td>
                  <td>{{ itemCount(o) }}</td>
                  <td class="text-end">{{ o.totalAmount | currency:'INR' }}</td>
                  <td><span class="badge" [class]="statusClass(o.status)">{{ o.status }}</span></td>
                  <td class="text-end"><a class="btn btn-sm btn-outline-primary" [routerLink]="['/orders', o.id]">View</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else if (!error()) {
      <p class="text-muted">Loading your orders...</p>
    }
  `
})
export class OrderListComponent {
  private api = inject(OrderService);
  orders = signal<Order[] | null>(null);
  error = signal('');
  statusClass = statusClass;

  constructor() {
    this.api.list().subscribe({
      next: o => this.orders.set(o),
      error: err => this.error.set(apiErrorMessage(err))
    });
  }

  itemCount(o: Order): number {
    return o.items.reduce((sum, i) => sum + i.quantity, 0);
  }
}