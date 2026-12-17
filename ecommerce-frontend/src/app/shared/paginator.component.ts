import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-paginator',
  standalone: true,
  template: `
    @if (totalPages > 1) {
      <nav aria-label="Pages">
        <ul class="pagination justify-content-center flex-wrap">
          <li class="page-item" [class.disabled]="page === 0">
            <button class="page-link" (click)="go(page - 1)">Previous</button>
          </li>
          @for (n of pages; track n) {
            <li class="page-item" [class.active]="n === page">
              <button class="page-link" (click)="go(n)">{{ n + 1 }}</button>
            </li>
          }
          <li class="page-item" [class.disabled]="page >= totalPages - 1">
            <button class="page-link" (click)="go(page + 1)">Next</button>
          </li>
        </ul>
      </nav>
    }`
})
export class PaginatorComponent {
  @Input() page = 0;
  @Input() totalPages = 0;
  @Output() pageChange = new EventEmitter<number>();

  /** Up to 5 page numbers around the current page. */
  get pages(): number[] {
    const start = Math.max(0, Math.min(this.page - 2, this.totalPages - 5));
    const end = Math.min(this.totalPages, start + 5);
    return Array.from({ length: end - start }, (_, i) => start + i);
  }

  go(p: number): void {
    if (p >= 0 && p < this.totalPages && p !== this.page) this.pageChange.emit(p);
  }
}