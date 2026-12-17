import { Component, inject } from '@angular/core';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    @if (toasts.toast(); as t) {
      <div class="toast-container position-fixed bottom-0 end-0 p-3" style="z-index: 1100">
        <div class="toast show border-0" role="alert"
             [class.text-bg-success]="t.type === 'success'"
             [class.text-bg-danger]="t.type === 'danger'">
          <div class="toast-body">{{ t.text }}</div>
        </div>
      </div>
    }`
})
export class ToastComponent {
  toasts = inject(ToastService);
}