import { Injectable, signal } from '@angular/core';

export interface Toast { type: 'success' | 'danger'; text: string; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  private _toast = signal<Toast | null>(null);
  readonly toast = this._toast.asReadonly();
  private timer?: ReturnType<typeof setTimeout>;

  success(text: string): void { this.show('success', text); }
  error(text: string): void { this.show('danger', text); }

  private show(type: Toast['type'], text: string): void {
    clearTimeout(this.timer);
    this._toast.set({ type, text });
    this.timer = setTimeout(() => this._toast.set(null), 3500);
  }
}