import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, Role } from '../models/models';

interface Session {
  token: string;
  name: string;
  email: string;
  role: Role;
  expiresAt: number;   // epoch millis
}

const STORAGE_KEY = 'shop_session';
const MAX_TIMEOUT = 2 ** 31 - 1;   // setTimeout limit (~24 days)

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private timer?: ReturnType<typeof setTimeout>;

  private _session = signal<Session | null>(this.load());
  readonly session = this._session.asReadonly();
  readonly isLoggedIn = computed(() => this._session() !== null);
  readonly isAdmin = computed(() => this._session()?.role === 'ADMIN');
  readonly isCustomer = computed(() => this._session()?.role === 'CUSTOMER');
  readonly name = computed(() => this._session()?.name ?? '');

  constructor() {
    const s = this._session();
    if (s) this.scheduleExpiry(s.expiresAt);
  }

  register(name: string, email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/register`, { name, email, password })
      .pipe(tap(res => this.save(res)));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap(res => this.save(res)));
  }

  /** Pure getter: returns the token only if it has not expired. */
  token(): string | null {
    const s = this._session();
    return s && Date.now() < s.expiresAt ? s.token : null;
  }

  /** Used by guards. Clears an expired session as a side effect. */
  isAuthenticated(): boolean {
    if (this.token()) return true;
    if (this._session()) this.logout();
    return false;
  }

  logout(): void {
    clearTimeout(this.timer);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    this._session.set(null);
  }

  private save(res: AuthResponse): void {
    const session: Session = {
      token: res.token,
      name: res.name,
      email: res.email,
      role: res.role,
      expiresAt: Date.now() + res.expiresInMs
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch { /* ignore */ }
    this._session.set(session);
    this.scheduleExpiry(session.expiresAt);
  }

  private load(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as Session;
      if (!s.token || Date.now() >= s.expiresAt) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return s;
    } catch {
      return null;
    }
  }

  private scheduleExpiry(expiresAt: number): void {
    clearTimeout(this.timer);
    const delay = expiresAt - Date.now();
    this.timer = setTimeout(() => {
      this.logout();
      this.router.navigate(['/login'], { queryParams: { expired: 1 } });
    }, Math.min(Math.max(delay, 0), MAX_TIMEOUT));
  }
}