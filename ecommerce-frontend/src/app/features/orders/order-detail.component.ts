import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { Order } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';
import { statusClass } from '../../core/utils/status';

type Notice = { type: 'success' | 'warning' | 'danger' | 'info'; text: string };

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe],
  template: `
    <a routerLink="/orders" class="small">&larr; All orders</a>

    @if (notice(); as n) {
      <div class="alert mt-3" [class]="'alert alert-' + n.type">{{ n.text }}</div>
    }
    @if (error()) {
      <div class="alert alert-danger mt-3">{{ error() }}</div>
    }

    @if (order(); as o) {
      <div class="d-flex justify-content-between align-items-center mt-3 mb-3">
        <h2 class="mb-0">Order #{{ o.id }}</h2>
        <span class="badge fs-6" [class]="statusClass(o.status)">{{ o.status }}</span>
      </div>
      <p class="text-muted">Placed on {{ o.createdAt | date:'medium' }}</p>

      <div class="row g-4">
        <div class="col-lg-8">
          <div class="table-responsive">
            <table class="table align-middle">
              <thead>
                <tr><th>Product</th><th class="text-end">Price</th><th class="text-center">Qty</th><th class="text-end">Subtotal</th></tr>
              </thead>
              <tbody>
                @for (i of o.items; track i.productId) {
                  <tr>
                    <td>{{ i.productName }}</td>
                    <td class="text-end">{{ i.priceAtPurchase | currency:'INR' }}</td>
                    <td class="text-center">{{ i.quantity }}</td>
                    <td class="text-end">{{ i.subtotal | currency:'INR' }}</td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr class="fw-bold">
                  <td colspan="3" class="text-end">Total</td>
                  <td class="text-end">{{ o.totalAmount | currency:'INR' }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div class="col-lg-4">
          <div class="card shadow-sm">
            <div class="card-body">
              <h6>Shipping address</h6>
              <p class="mb-3" style="white-space: pre-line">{{ o.shippingAddress }}</p>

              @if (o.status === 'PENDING') {
                <button class="btn btn-success w-100 mb-2" [disabled]="busy()" (click)="pay()">
                  {{ busy() ? 'Please wait...' : 'Pay now ' + (o.totalAmount | currency:'INR') }}
                </button>
                <button class="btn btn-outline-danger w-100" [disabled]="busy()" (click)="cancel()">
                  Cancel order
                </button>
              }
            </div>
          </div>
        </div>
      </div>
    } @else if (loading()) {
      <p class="text-muted mt-3">Loading order...</p>
    }
  `
})
export class OrderDetailComponent {
  private route = inject(ActivatedRoute);
  private api = inject(OrderService);
  private payments = inject(PaymentService);
  private id = Number(this.route.snapshot.paramMap.get('id'));

  order = signal<Order | null>(null);
  loading = signal(true);
  busy = signal(false);
  error = signal('');
  notice = signal<Notice | null>(null);
  statusClass = statusClass;

  constructor() {
    const result = this.route.snapshot.queryParamMap.get('result');
    this.api.get(this.id).subscribe({
      next: o => {
        this.order.set(o);
        this.loading.set(false);
        this.initialNotice(result, o);
      },
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); }
    });
  }

  /** The URL can be edited by anyone, so "paid" is only shown if the server agrees. */
  private initialNotice(result: string | null, o: Order): void {
    if (result === 'paid' && o.status === 'PAID') {
      this.notice.set({ type: 'success', text: 'Payment successful. Thank you for your order!' });
    } else if (result === 'cancelled' && o.status === 'PENDING') {
      this.notice.set({ type: 'warning', text: 'Payment was not completed. Your order is saved. You can pay now or cancel it.' });
    } else if (result === 'failed' && o.status === 'PENDING') {
      this.notice.set({ type: 'danger', text: 'We could not complete the payment. If money was deducted, it will show here shortly. You can also try again.' });
    }
  }

  async pay(): Promise<void> {
    const o = this.order();
    if (!o || this.busy()) return;
    this.busy.set(true);
    this.notice.set(null);

    const outcome = await this.payments.pay(o.id);
    try {
      this.order.set(await firstValueFrom(this.api.get(o.id)));   // show the real status from the server
    } catch { /* keep what we have */ }

    if (outcome.status === 'paid') {
      this.notice.set({ type: 'success', text: 'Payment successful. Thank you for your order!' });
    } else if (outcome.status === 'cancelled') {
      this.notice.set({ type: 'warning', text: 'Payment was not completed.' });
    } else {
      this.notice.set({ type: 'danger', text: outcome.message });
    }
    this.busy.set(false);
  }

  cancel(): void {
    if (this.busy() || !confirm('Cancel this order? The items will go back into stock.')) return;
    this.busy.set(true);
    this.notice.set(null);
    this.api.cancel(this.id).subscribe({
      next: o => {
        this.order.set(o);
        this.notice.set({ type: 'info', text: 'Your order has been cancelled.' });
        this.busy.set(false);
      },
      error: err => { this.notice.set({ type: 'danger', text: apiErrorMessage(err) }); this.busy.set(false); }
    });
  }
}