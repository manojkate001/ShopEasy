import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { AdminOrderService } from '../../core/services/admin-order.service';
import { ToastService } from '../../core/services/toast.service';
import { Order, OrderStatus, PageResponse } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';
import { statusClass } from '../../core/utils/status';
import { PaginatorComponent } from '../../shared/paginator.component';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, PaginatorComponent],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h4 class="mb-0">
        Orders
        @if (result(); as r) { <small class="text-muted fs-6">({{ r.totalElements }})</small> }
      </h4>
      <select class="form-select w-auto" aria-label="Filter by status"
              [value]="status()" (change)="setFilter($any($event.target).value)">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
      </select>
    </div>

    @if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    }

    @if (result(); as r) {
      @if (r.content.length === 0) {
        <p class="text-muted">No orders found.</p>
      } @else {
        <div class="table-responsive" [class.opacity-50]="loading()">
          <table class="table align-middle">
            <thead>
              <tr>
                <th>Order</th><th>Date</th><th>Items</th>
                <th class="text-end">Total</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              @for (o of r.content; track o.id) {
                <tr>
                  <td>#{{ o.id }}</td>
                  <td>{{ o.createdAt | date:'medium' }}</td>
                  <td>{{ itemCount(o) }}</td>
                  <td class="text-end">{{ o.totalAmount | currency:'INR' }}</td>
                  <td><span class="badge" [class]="statusClass(o.status)">{{ o.status }}</span></td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-secondary" (click)="toggle(o.id)">
                      {{ expandedId() === o.id ? 'Hide' : 'Details' }}
                    </button>
                    @if (o.status === 'PAID') {
                      <button class="btn btn-sm btn-primary ms-1" [disabled]="busyId() !== null"
                              (click)="change(o, 'SHIPPED')">Mark shipped</button>
                    }
                    @if (o.status === 'SHIPPED') {
                      <button class="btn btn-sm btn-primary ms-1" [disabled]="busyId() !== null"
                              (click)="change(o, 'DELIVERED')">Mark delivered</button>
                    }
                    @if (o.status === 'PENDING' || o.status === 'PAID') {
                      <button class="btn btn-sm btn-outline-danger ms-1" [disabled]="busyId() !== null"
                              (click)="change(o, 'CANCELLED', cancelText(o))">Cancel</button>
                    }
                  </td>
                </tr>
                @if (expandedId() === o.id) {
                  <tr class="table-light">
                    <td colspan="6">
                      <div class="row g-3">
                        <div class="col-md-7">
                          <strong>Items</strong>
                          <ul class="mb-0">
                            @for (i of o.items; track i.productId) {
                              <li>{{ i.productName }} &times; {{ i.quantity }}
                                at {{ i.priceAtPurchase | currency:'INR' }}</li>
                            }
                          </ul>
                        </div>
                        <div class="col-md-5">
                          <strong>Ship to</strong>
                          <div style="white-space: pre-line">{{ o.shippingAddress }}</div>
                        </div>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-paginator [page]="r.page" [totalPages]="r.totalPages" (pageChange)="goTo($event)" />
      }
    } @else if (loading()) {
      <p class="text-muted">Loading orders...</p>
    }
  `
})
export class AdminOrdersComponent {
  private api = inject(AdminOrderService);
  private toast = inject(ToastService);

  readonly statuses: OrderStatus[] = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
  readonly pageSize = 10;
  statusClass = statusClass;

  result = signal<PageResponse<Order> | null>(null);
  status = signal<OrderStatus | ''>('');
  page = signal(0);
  loading = signal(false);
  error = signal('');
  busyId = signal<number | null>(null);
  expandedId = signal<number | null>(null);

  private sub?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
    this.load();
  }

  load(): void {
    this.sub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.sub = this.api.list(this.status() || null, this.page(), this.pageSize).subscribe({
      next: r => {
        if (r.content.length === 0 && this.page() > 0) {   // the last row on this page just left the filter
          this.page.set(Math.max(0, r.totalPages - 1));
          this.load();
          return;
        }
        this.result.set(r);
        this.loading.set(false);
      },
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); }
    });
  }

  setFilter(value: string): void {
    this.status.set(value as OrderStatus | '');
    this.page.set(0);
    this.expandedId.set(null);
    this.load();
  }

  goTo(p: number): void {
    this.page.set(p);
    this.load();
  }

  toggle(id: number): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  itemCount(o: Order): number {
    return o.items.reduce((sum, i) => sum + i.quantity, 0);
  }

  cancelText(o: Order): string {
    return o.status === 'PAID'
      ? `Cancel PAID order #${o.id}? The items go back into stock, but the customer is NOT refunded automatically. Refund it from the Razorpay dashboard.`
      : `Cancel order #${o.id}? The items go back into stock.`;
  }

  change(o: Order, next: OrderStatus, confirmText?: string): void {
    if (this.busyId() !== null) return;
    if (confirmText && !confirm(confirmText)) return;

    this.busyId.set(o.id);
    this.api.updateStatus(o.id, next).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(`Order #${o.id} is now ${next}`);
        this.load();
      },
      error: err => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(err));
        this.load();   // the list may be stale (e.g. changed in another tab), so refresh it
      }
    });
  }
}