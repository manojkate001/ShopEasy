import { Injectable, NgZone, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaymentInit, PaymentResult } from '../models/models';
import { AuthService } from './auth.service';
import { apiErrorMessage } from '../utils/api-error';

export type PayOutcome =
  | { status: 'paid' }
  | { status: 'cancelled' }                    // customer closed the popup
  | { status: 'failed'; message: string };

type PopupResult =
  | { type: 'success'; paymentId: string; signature: string }
  | { type: 'dismissed' };

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private zone = inject(NgZone);
  private base = `${environment.apiUrl}/payments`;
  private scriptPromise?: Promise<void>;

  /** Runs the whole payment for an existing PENDING order. Never throws. */
  async pay(orderId: number): Promise<PayOutcome> {
    let init: PaymentInit;
    try {
      await this.loadScript();
      init = await firstValueFrom(this.http.post<PaymentInit>(`${this.base}/create/${orderId}`, {}));
    } catch (err) {
      return { status: 'failed', message: this.message(err, 'Could not open the payment window. Check your connection and try again.') };
    }

    const popup = await this.openPopup(init);
    if (popup.type === 'dismissed') return { status: 'cancelled' };

    try {
      await firstValueFrom(this.http.post<PaymentResult>(`${this.base}/verify`, {
        razorpayOrderId: init.razorpayOrderId,
        razorpayPaymentId: popup.paymentId,
        razorpaySignature: popup.signature
      }));
      return { status: 'paid' };
    } catch (err) {
      return { status: 'failed', message: this.message(err, 'We could not confirm your payment. If money was deducted, check My Orders in a few minutes.') };
    }
  }

  private openPopup(init: PaymentInit): Promise<PopupResult> {
    return new Promise(resolve => {
      const s = this.auth.session();
      const options = {
        key: init.keyId,
        amount: init.amount,
        currency: init.currency,
        order_id: init.razorpayOrderId,
        name: 'ShopEasy',
        description: `Order #${init.orderId}`,
        prefill: { name: s?.name, email: s?.email },
        theme: { color: '#0d6efd' },
        // Razorpay calls these outside Angular, so we re-enter the zone to keep the UI updating
        handler: (res: any) => this.zone.run(() => resolve({
          type: 'success',
          paymentId: res.razorpay_payment_id,
          signature: res.razorpay_signature
        })),
        modal: { ondismiss: () => this.zone.run(() => resolve({ type: 'dismissed' })) }
      };
      new (window as any).Razorpay(options).open();
    });
  }

  private loadScript(): Promise<void> {
    if ((window as any).Razorpay) return Promise.resolve();
    this.scriptPromise ??= new Promise<void>((resolve, reject) => {
      const el = document.createElement('script');
      el.src = SCRIPT_URL;
      el.onload = () => resolve();
      el.onerror = () => { this.scriptPromise = undefined; reject(new Error('script blocked')); };
      document.body.appendChild(el);
    });
    return this.scriptPromise;
  }

  private message(err: unknown, fallback: string): string {
    return err instanceof HttpErrorResponse ? apiErrorMessage(err) : fallback;
  }
}