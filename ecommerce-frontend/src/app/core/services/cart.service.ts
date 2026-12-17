import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cart } from '../models/models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CartService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = `${environment.apiUrl}/cart`;

  private _cart = signal<Cart | null>(null);
  readonly cart = this._cart.asReadonly();
  readonly count = computed(() => this._cart()?.totalItems ?? 0);

  constructor() {
    // Load the cart when a customer logs in, drop it when they log out,
    // so one user never sees another user's cart.
    effect(() => {
      const isCustomer = this.auth.isCustomer();
      untracked(() => {
        if (isCustomer) {
          this.refresh().subscribe({ error: () => { /* 401 is handled by the interceptor */ } });
        } else {
          this._cart.set(null);
        }
      });
    });
  }

  refresh(): Observable<Cart> {
    return this.http.get<Cart>(this.base).pipe(tap(c => this._cart.set(c)));
  }

  add(productId: number, quantity = 1): Observable<Cart> {
    return this.http.post<Cart>(`${this.base}/items`, { productId, quantity })
      .pipe(tap(c => this._cart.set(c)));
  }

  update(itemId: number, quantity: number): Observable<Cart> {
    return this.http.put<Cart>(`${this.base}/items/${itemId}`, { quantity })
      .pipe(tap(c => this._cart.set(c)));
  }

  remove(itemId: number): Observable<Cart> {
    return this.http.delete<Cart>(`${this.base}/items/${itemId}`)
      .pipe(tap(c => this._cart.set(c)));
  }

  clear(): Observable<Cart> {
    return this.http.delete<Cart>(this.base).pipe(tap(c => this._cart.set(c)));
  }
}