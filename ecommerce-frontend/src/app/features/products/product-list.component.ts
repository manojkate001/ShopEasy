import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, debounceTime } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { Category, PageResponse, Product } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe],
  styles: [`
    .product-img { height: 180px; width: 100%; object-fit: cover; }
    .desc { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  `],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h2 class="mb-0">Products</h2>
      <div>
        @if (result(); as r) { <span class="text-muted me-2">{{ r.totalElements }} item(s)</span> }
        <button type="button" class="btn btn-link btn-sm" (click)="reset()">Clear filters</button>
      </div>
    </div>

    <form [formGroup]="form" class="row g-2 mb-4">
      <div class="col-12 col-md-4">
        <input type="search" class="form-control" placeholder="Search products..."
               aria-label="Search" formControlName="keyword">
      </div>
      <div class="col-6 col-md-2">
        <select class="form-select" aria-label="Category" formControlName="categoryId">
          <option [ngValue]="null">All categories</option>
          @for (c of categories(); track c.id) {
            <option [ngValue]="c.id">{{ c.name }}</option>
          }
        </select>
      </div>
      <div class="col-6 col-md-2">
        <input type="number" min="0" class="form-control" placeholder="Min price"
               aria-label="Minimum price" formControlName="minPrice">
      </div>
      <div class="col-6 col-md-2">
        <input type="number" min="0" class="form-control" placeholder="Max price"
               aria-label="Maximum price" formControlName="maxPrice">
      </div>
      <div class="col-6 col-md-2">
        <select class="form-select" aria-label="Sort" formControlName="sort">
          @for (o of sortOptions; track o.value) {
            <option [value]="o.value">{{ o.label }}</option>
          }
        </select>
      </div>
    </form>

    @if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    }

    @if (result(); as r) {
      @if (r.content.length === 0) {
        <div class="text-center py-5">
          <p class="lead mb-2">No products match your filters.</p>
          <button type="button" class="btn btn-outline-primary" (click)="reset()">Clear filters</button>
        </div>
      } @else {
        <div class="row g-4" [class.opacity-50]="loading()">
          @for (p of r.content; track p.id) {
            <div class="col-sm-6 col-lg-3">
              <div class="card h-100 shadow-sm">
                @if (hasImage(p)) {
                  <img [src]="p.imageUrl" [alt]="p.name" class="card-img-top product-img"
                       (error)="imageFailed(p.id)">
                } @else {
                  <div class="product-img d-flex align-items-center justify-content-center bg-light text-muted">
                    No image
                  </div>
                }
                <div class="card-body d-flex flex-column">
                  <span class="badge text-bg-secondary align-self-start mb-2">{{ p.categoryName }}</span>
                  <h6 class="card-title">{{ p.name }}</h6>
                  <p class="card-text text-muted small desc flex-grow-1">{{ p.description }}</p>

                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <strong>{{ p.price | currency:'INR' }}</strong>
                    @if (p.stock === 0) {
                      <span class="badge text-bg-danger">Out of stock</span>
                    } @else if (p.stock <= 5) {
                      <span class="badge text-bg-warning">Only {{ p.stock }} left</span>
                    }
                  </div>

                  @if (!auth.isAdmin()) {
                    <button class="btn btn-primary btn-sm"
                            [disabled]="p.stock === 0 || addingId() === p.id"
                            (click)="add(p)">
                      {{ addingId() === p.id ? 'Adding...' : 'Add to cart' }}
                    </button>
                  }
                </div>
              </div>
            </div>
          }
        </div>

        @if (r.totalPages > 1) {
          <nav class="mt-4" aria-label="Product pages">
            <ul class="pagination justify-content-center flex-wrap">
              <li class="page-item" [class.disabled]="r.page === 0">
                <button class="page-link" (click)="goTo(r.page - 1)">Previous</button>
              </li>
              @for (n of pages(); track n) {
                <li class="page-item" [class.active]="n === r.page">
                  <button class="page-link" (click)="goTo(n)">{{ n + 1 }}</button>
                </li>
              }
              <li class="page-item" [class.disabled]="r.last">
                <button class="page-link" (click)="goTo(r.page + 1)">Next</button>
              </li>
            </ul>
          </nav>
        }
      }
    } @else if (loading()) {
      <p class="text-muted">Loading products...</p>
    }

    @if (notice(); as n) {
      <div class="toast-container position-fixed bottom-0 end-0 p-3">
        <div class="toast show align-items-center border-0" role="alert"
             [class.text-bg-success]="n.type === 'success'"
             [class.text-bg-danger]="n.type === 'danger'">
          <div class="d-flex"><div class="toast-body">{{ n.text }}</div></div>
        </div>
      </div>
    }
  `
})
export class ProductListComponent {
  private fb = inject(FormBuilder);
  private productApi = inject(ProductService);
  private cart = inject(CartService);
  private router = inject(Router);
  auth = inject(AuthService);

  readonly sortOptions = [
    { label: 'Newest first', value: 'id,desc' },
    { label: 'Price: low to high', value: 'price,asc' },
    { label: 'Price: high to low', value: 'price,desc' },
    { label: 'Name: A to Z', value: 'name,asc' }
  ];
  readonly pageSize = 8;

  categories = signal<Category[]>([]);
  result = signal<PageResponse<Product> | null>(null);
  page = signal(0);
  loading = signal(false);
  error = signal('');
  addingId = signal<number | null>(null);
  notice = signal<{ type: 'success' | 'danger'; text: string } | null>(null);
  failedImages = signal<Set<number>>(new Set());

  private sub?: Subscription;
  private noticeTimer?: ReturnType<typeof setTimeout>;

  form = this.fb.group({
    keyword: [''],
    categoryId: [null as number | null],
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    sort: ['id,desc']
  });

  /** Up to 5 page numbers around the current page. */
  pages = computed(() => {
    const r = this.result();
    if (!r) return [];
    const start = Math.max(0, Math.min(r.page - 2, r.totalPages - 5));
    const end = Math.min(r.totalPages, start + 5);
    return Array.from({ length: end - start }, (_, i) => start + i);
  });

  constructor() {
    this.productApi.categories().subscribe({
      next: c => this.categories.set(c),
      error: () => { /* filters still work without the category list */ }
    });

    // wait for the user to stop typing, then go back to page 1 and reload
    this.form.valueChanges.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => {
      this.page.set(0);
      this.load();
    });

    inject(DestroyRef).onDestroy(() => {
      this.sub?.unsubscribe();
      clearTimeout(this.noticeTimer);
    });

    this.load();
  }

  load(): void {
    this.sub?.unsubscribe();   // cancel the previous request so stale responses can't overwrite newer ones
    const v = this.form.getRawValue();
    const [sortBy, direction] = (v.sort ?? 'id,desc').split(',');

    this.loading.set(true);
    this.error.set('');
    this.sub = this.productApi.search({
      keyword: v.keyword,
      categoryId: v.categoryId,
      minPrice: v.minPrice,
      maxPrice: v.maxPrice,
      page: this.page(),
      size: this.pageSize,
      sortBy,
      direction
    }).subscribe({
      next: r => { this.result.set(r); this.loading.set(false); },
      error: err => { this.error.set(apiErrorMessage(err)); this.loading.set(false); }
    });
  }

  goTo(p: number): void {
    const r = this.result();
    if (!r || p < 0 || p >= r.totalPages || p === this.page()) return;
    this.page.set(p);
    this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset(): void {
    this.form.reset({ keyword: '', categoryId: null, minPrice: null, maxPrice: null, sort: 'id,desc' });
  }

  hasImage(p: Product): boolean {
    return !!p.imageUrl && !this.failedImages().has(p.id);
  }

  imageFailed(id: number): void {
    this.failedImages.update(s => new Set(s).add(id));
  }

  add(p: Product): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.addingId.set(p.id);
    this.cart.add(p.id, 1).subscribe({
      next: () => { this.addingId.set(null); this.toast('success', `${p.name} added to cart`); },
      error: err => { this.addingId.set(null); this.toast('danger', apiErrorMessage(err)); }
    });
  }

  private toast(type: 'success' | 'danger', text: string): void {
    clearTimeout(this.noticeTimer);
    this.notice.set({ type, text });
    this.noticeTimer = setTimeout(() => this.notice.set(null), 3000);
  }
}