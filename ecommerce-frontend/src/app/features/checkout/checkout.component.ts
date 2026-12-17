import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { Cart, Order } from '../../core/models/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/utils/api-error';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  template: `
    <h2 class="mb-3">Checkout</h2>

    @if (error()) {
      <div class="alert alert-danger">
        {{ error() }}
        @if (fieldErrors().length) {
          <ul class="mb-0 mt-1">@for (e of fieldErrors(); track e) { <li>{{ e }}</li> }</ul>
        }
      </div>
    }

    @if (summary(); as c) {
      @if (c.items.length === 0) {
        <div class="text-center py-5">
          <p class="lead">Your cart is empty.</p>
          <a class="btn btn-primary" routerLink="/products">Browse products</a>
        </div>
      } @else {
        <div class="row g-4">
          <div class="col-lg-7">
            <form [formGroup]="form" (ngSubmit)="placeOrder()" novalidate>
              <label class="form-label" for="address">Shipping address</label>
              <textarea id="address" rows="4" maxlength="500" class="form-control"
                        placeholder="House no, street, city, state, PIN code"
                        formControlName="shippingAddress" [class.is-invalid]="invalid()"></textarea>
              <div class="invalid-feedback">Shipping address is required</div>

              <button class="btn btn-success mt-3" type="submit" [disabled]="busy()">
                {{ busy() ? 'Processing...' : 'Place order and pay ' + (c.totalAmount | currency:'INR') }}
              </button>
              @if (busy()) {
                <p class="text-muted small mt-2">Please don't close or refresh this page.</p>
              }
            </form>
          </div>

          <div class="col-lg-5">
            <div class="card shadow-sm">
              <div class="card-body">
                <h5 class="card-title">Order summary</h5>
                @for (i of c.items; track i.itemId) {
                  <div class="d-flex justify-content-between small mb-1">
                    <span>{{ i.productName }} &times; {{ i.quantity }}</span>
                    <span>{{ i.subtotal | currency:'INR' }}</span>
                  </div>
                }
                <hr>
                <div class="d-flex justify-content-between fw-bold fs-5">
                  <span>Total</span><span>{{ c.totalAmount | currency:'INR' }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    } @else if (!error()) {
      <p class="text-muted">Loading...</p>
    }
  `
})
export class CheckoutComponent {
  private fb = inject(FormBuilder);
  private cart = inject(CartService);
  private orders = inject(OrderService);
  private payments = inject(PaymentService);
  private router = inject(Router);

  summary = signal<Cart | null>(null);   // snapshot, so the page doesn't flip to "empty" mid-payment
  busy = signal(false);
  error = signal('');
  fieldErrors = signal<string[]>([]);

  form = this.fb.nonNullable.group({
    shippingAddress: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(500)]]
  });

  constructor() {
    this.cart.refresh().subscribe({
      next: c => this.summary.set(c),
      error: err => this.error.set(apiErrorMessage(err))
    });
  }

  invalid(): boolean {
    const c = this.form.controls.shippingAddress;
    return c.invalid && (c.touched || c.dirty);
  }

  async placeOrder(): Promise<void> {
    if (this.busy()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.fieldErrors.set([]);

    let order: Order;
    try {
      order = await firstValueFrom(this.orders.checkout(this.form.getRawValue().shippingAddress));
    } catch (err) {
      this.error.set(apiErrorMessage(err));        // e.g. "Insufficient stock for '...'"
      this.fieldErrors.set(apiFieldErrors(err));
      this.busy.set(false);
      return;
    }

    // the server emptied the cart, so refresh the navbar badge
    this.cart.refresh().subscribe({ error: () => { /* not critical */ } });

    const outcome = await this.payments.pay(order.id);
    this.busy.set(false);
    this.router.navigate(['/orders', order.id], { queryParams: { result: outcome.status } });
  }
}