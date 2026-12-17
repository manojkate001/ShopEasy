import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, debounceTime } from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, PageResponse, Product, ProductRequest } from '../../core/models/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/utils/api-error';
import { PaginatorComponent } from '../../shared/paginator.component';

const wholeNumber = (c: AbstractControl): ValidationErrors | null =>
  c.value == null || Number.isInteger(c.value) ? null : { whole: true };

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, PaginatorComponent],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h4 class="mb-0">
        Products
        @if (result(); as r) { <small class="text-muted fs-6">({{ r.totalElements }})</small> }
      </h4>
      <div class="d-flex gap-2">
        <input #q type="search" class="form-control" placeholder="Search by name"
               aria-label="Search products" (keyup.enter)="search(q.value)">
        <button class="btn btn-outline-secondary" type="button" (click)="search(q.value)">Search</button>
        <button class="btn btn-primary text-nowrap" type="button" (click)="startCreate()">+ New product</button>
      </div>
    </div>

    @if (formOpen()) {
      <div class="card shadow-sm mb-4">
        <div class="card-body">
          <h5 class="card-title">{{ editId() ? 'Edit product #' + editId() : 'New product' }}</h5>

          @if (formError()) {
            <div class="alert alert-danger">
              {{ formError() }}
              @if (fieldErrors().length) {
                <ul class="mb-0 mt-1">@for (e of fieldErrors(); track e) { <li>{{ e }}</li> }</ul>
              }
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label" for="p-name">Name</label>
                <input id="p-name" class="form-control" formControlName="name" [class.is-invalid]="invalid('name')">
                <div class="invalid-feedback">Name is required (max 255 characters)</div>
              </div>
              <div class="col-6 col-md-3">
                <label class="form-label" for="p-price">Price (INR)</label>
                <input id="p-price" type="number" step="0.01" class="form-control" formControlName="price"
                       [class.is-invalid]="invalid('price')">
                <div class="invalid-feedback">At least 0.01, with at most 2 decimals</div>
              </div>
              <div class="col-6 col-md-3">
                <label class="form-label" for="p-stock">Stock</label>
                <input id="p-stock" type="number" step="1" class="form-control" formControlName="stock"
                       [class.is-invalid]="invalid('stock')">
                <div class="invalid-feedback">A whole number, 0 or more</div>
              </div>

              <div class="col-md-6">
                <label class="form-label" for="p-cat">Category</label>
                <select id="p-cat" class="form-select" formControlName="categoryId" [class.is-invalid]="invalid('categoryId')">
                  <option [ngValue]="null">Select a category</option>
                  @for (c of categories(); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                </select>
                <div class="invalid-feedback">Choose a category</div>
                @if (categories().length === 0) {
                  <div class="form-text text-danger">No categories yet. Create one in the Categories tab first.</div>
                }
              </div>

              <div class="col-md-6">
                <label class="form-label" for="p-img">Image URL (optional)</label>
                <input id="p-img" class="form-control" formControlName="imageUrl" placeholder="https://..."
                       [class.is-invalid]="invalid('imageUrl')">
                <div class="invalid-feedback">Max 255 characters</div>
                @if (previewUrl() && !previewFailed()) {
                  <img [src]="previewUrl()" alt="Preview" class="mt-2 rounded border" style="max-height: 120px"
                       (error)="previewFailed.set(true)">
                }
                @if (previewFailed()) {
                  <div class="form-text text-danger">This image could not be loaded.</div>
                }
              </div>

              <div class="col-12">
                <label class="form-label" for="p-desc">Description (optional)</label>
                <textarea id="p-desc" rows="3" class="form-control" formControlName="description"
                          [class.is-invalid]="invalid('description')"></textarea>
                <div class="invalid-feedback">Max 2000 characters</div>
              </div>
            </div>

            <div class="mt-3 d-flex gap-2">
              <button class="btn btn-success" type="submit" [disabled]="saving()">
                {{ saving() ? 'Saving...' : 'Save' }}
              </button>
              <button class="btn btn-outline-secondary" type="button" (click)="closeForm()">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    }

    @if (result(); as r) {
      @if (r.content.length === 0) {
        <p class="text-muted">No products found.</p>
      } @else {
        <div class="table-responsive" [class.opacity-50]="loading()">
          <table class="table align-middle">
            <thead>
              <tr>
                <th style="width: 72px"></th><th>Name</th><th>Category</th>
                <th class="text-end">Price</th><th class="text-center">Stock</th><th></th>
              </tr>
            </thead>
            <tbody>
              @for (p of r.content; track p.id) {
                <tr>
                  <td>
                    @if (p.imageUrl && !failedImages().has(p.id)) {
                      <img [src]="p.imageUrl" [alt]="p.name" width="56" height="56" class="rounded"
                           style="object-fit: cover" (error)="imageFailed(p.id)">
                    } @else {
                      <div class="bg-light rounded text-muted small d-flex align-items-center justify-content-center"
                           style="width: 56px; height: 56px">n/a</div>
                    }
                  </td>
                  <td>{{ p.name }}</td>
                  <td><span class="badge text-bg-secondary">{{ p.categoryName }}</span></td>
                  <td class="text-end">{{ p.price | currency:'INR' }}</td>
                  <td class="text-center"><span class="badge" [class]="stockClass(p.stock)">{{ p.stock }}</span></td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="startEdit(p)">Edit</button>
                    <button class="btn btn-sm btn-outline-danger" [disabled]="deletingId() === p.id"
                            (click)="remove(p)">Delete</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-paginator [page]="r.page" [totalPages]="r.totalPages" (pageChange)="goTo($event)" />
      }
    } @else if (loading()) {
      <p class="text-muted">Loading products...</p>
    }
  `
})
export class AdminProductsComponent {
  private fb = inject(FormBuilder);
  private api = inject(ProductService);
  private toast = inject(ToastService);

  readonly pageSize = 10;

  categories = signal<Category[]>([]);
  result = signal<PageResponse<Product> | null>(null);
  page = signal(0);
  keyword = signal('');
  loading = signal(false);
  error = signal('');
  failedImages = signal<Set<number>>(new Set());

  formOpen = signal(false);
  editId = signal<number | null>(null);
  saving = signal(false);
  formError = signal('');
  fieldErrors = signal<string[]>([]);
  deletingId = signal<number | null>(null);
  previewUrl = signal('');
  previewFailed = signal(false);

  private sub?: Subscription;

  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    price: [null as number | null, [Validators.required, Validators.min(0.01), Validators.max(99999999.99),
                                    Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
    stock: [null as number | null, [Validators.required, Validators.min(0), wholeNumber]],
    categoryId: [null as number | null, Validators.required],
    imageUrl: ['', Validators.maxLength(255)],
    description: ['', Validators.maxLength(2000)]
  });

  constructor() {
    this.api.categories().subscribe({
      next: c => this.categories.set(c),
      error: err => this.error.set(apiErrorMessage(err))
    });

    this.form.controls.imageUrl.valueChanges.pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(v => { this.previewUrl.set((v ?? '').trim()); this.previewFailed.set(false); });

    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
    this.load();
  }

  load(): void {
    this.sub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.sub = this.api.search({
      keyword: this.keyword(), page: this.page(), size: this.pageSize, sortBy: 'id', direction: 'desc'
    }).subscribe({
      next: r => {
        if (r.content.length === 0 && this.page() > 0) {   // we deleted the last item on this page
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

  search(text: string): void {
    this.keyword.set(text);
    this.page.set(0);
    this.load();
  }

  goTo(p: number): void {
    this.page.set(p);
    this.load();
  }

  invalid(name: 'name' | 'price' | 'stock' | 'categoryId' | 'imageUrl' | 'description'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  stockClass(stock: number): string {
    return stock === 0 ? 'text-bg-danger' : stock <= 5 ? 'text-bg-warning' : 'text-bg-success';
  }

  imageFailed(id: number): void {
    this.failedImages.update(s => new Set(s).add(id));
  }

  startCreate(): void {
    this.editId.set(null);
    this.form.reset({ name: '', price: null, stock: null, categoryId: null, imageUrl: '', description: '' });
    this.openForm('');
  }

  startEdit(p: Product): void {
    this.editId.set(p.id);
    this.form.reset({
      name: p.name, price: p.price, stock: p.stock, categoryId: p.categoryId,
      imageUrl: p.imageUrl ?? '', description: p.description ?? ''
    });
    this.openForm(p.imageUrl ?? '');
  }

  private openForm(image: string): void {
    this.formError.set('');
    this.fieldErrors.set([]);
    this.previewUrl.set(image);
    this.previewFailed.set(false);
    this.formOpen.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editId.set(null);
  }

  save(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: ProductRequest = {
      name: (v.name ?? '').trim(),
      description: (v.description ?? '').trim() || null,
      price: v.price!,
      stock: v.stock!,
      imageUrl: (v.imageUrl ?? '').trim() || null,
      categoryId: v.categoryId!
    };

    const id = this.editId();
    this.saving.set(true);
    this.formError.set('');
    this.fieldErrors.set([]);

    (id ? this.api.update(id, body) : this.api.create(body)).subscribe({
      next: p => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(id ? `${p.name} updated` : `${p.name} created`);
        this.failedImages.set(new Set());
        if (!id) this.page.set(0);   // new products appear on page 1 (newest first)
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(err));
        this.fieldErrors.set(apiFieldErrors(err));
      }
    });
  }

  remove(p: Product): void {
    if (this.deletingId() !== null || !confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    this.deletingId.set(p.id);
    this.api.remove(p.id).subscribe({
      next: () => { this.deletingId.set(null); this.toast.success(`${p.name} deleted`); this.load(); },
      error: err => {
        this.deletingId.set(null);
        this.toast.error(err.status === 409
          ? 'This product is in a cart or an existing order, so it cannot be deleted. Set its stock to 0 instead.'
          : apiErrorMessage(err));
      }
    });
  }
}