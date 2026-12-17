import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { Category } from '../../core/models/models';
import { apiErrorMessage, apiFieldErrors } from '../../core/utils/api-error';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h4 class="mb-0">Categories</h4>
      <button class="btn btn-primary" type="button" (click)="startCreate()">+ New category</button>
    </div>

    @if (formOpen()) {
      <div class="card shadow-sm mb-4">
        <div class="card-body">
          <h5 class="card-title">{{ editId() ? 'Edit category #' + editId() : 'New category' }}</h5>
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
              <div class="col-md-5">
                <label class="form-label" for="c-name">Name</label>
                <input id="c-name" class="form-control" formControlName="name" [class.is-invalid]="nameInvalid()">
                <div class="invalid-feedback">Name is required (max 100 characters)</div>
              </div>
              <div class="col-md-7">
                <label class="form-label" for="c-desc">Description (optional)</label>
                <input id="c-desc" class="form-control" formControlName="description"
                       [class.is-invalid]="form.controls.description.invalid">
                <div class="invalid-feedback">Max 255 characters</div>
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

    @if (categories(); as list) {
      @if (list.length === 0) {
        <p class="text-muted">No categories yet. Create the first one.</p>
      } @else {
        <div class="table-responsive">
          <table class="table align-middle">
            <thead><tr><th>#</th><th>Name</th><th>Description</th><th></th></tr></thead>
            <tbody>
              @for (c of list; track c.id) {
                <tr>
                  <td>{{ c.id }}</td>
                  <td>{{ c.name }}</td>
                  <td class="text-muted">{{ c.description }}</td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="startEdit(c)">Edit</button>
                    <button class="btn btn-sm btn-outline-danger" [disabled]="deletingId() === c.id"
                            (click)="remove(c)">Delete</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else if (!error()) {
      <p class="text-muted">Loading categories...</p>
    }
  `
})
export class AdminCategoriesComponent {
  private fb = inject(FormBuilder);
  private api = inject(ProductService);
  private toast = inject(ToastService);

  categories = signal<Category[] | null>(null);
  error = signal('');
  formOpen = signal(false);
  editId = signal<number | null>(null);
  saving = signal(false);
  formError = signal('');
  fieldErrors = signal<string[]>([]);
  deletingId = signal<number | null>(null);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    description: ['', Validators.maxLength(255)]
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.api.categories().subscribe({
      next: c => this.categories.set(c),
      error: err => this.error.set(apiErrorMessage(err))
    });
  }

  nameInvalid(): boolean {
    const c = this.form.controls.name;
    return c.invalid && (c.touched || c.dirty);
  }

  startCreate(): void {
    this.editId.set(null);
    this.form.reset({ name: '', description: '' });
    this.open();
  }

  startEdit(c: Category): void {
    this.editId.set(c.id);
    this.form.reset({ name: c.name, description: c.description ?? '' });
    this.open();
  }

  private open(): void {
    this.formError.set('');
    this.fieldErrors.set([]);
    this.formOpen.set(true);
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
    const body = { name: v.name.trim(), description: v.description.trim() || null };
    const id = this.editId();

    this.saving.set(true);
    this.formError.set('');
    this.fieldErrors.set([]);
    (id ? this.api.updateCategory(id, body) : this.api.createCategory(body)).subscribe({
      next: c => {
        this.saving.set(false);
        this.closeForm();
        this.toast.success(id ? `${c.name} updated` : `${c.name} created`);
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(err));
        this.fieldErrors.set(apiFieldErrors(err));
      }
    });
  }

  remove(c: Category): void {
    if (this.deletingId() !== null || !confirm(`Delete category "${c.name}"?`)) return;
    this.deletingId.set(c.id);
    this.api.deleteCategory(c.id).subscribe({
      next: () => { this.deletingId.set(null); this.toast.success(`${c.name} deleted`); this.load(); },
      error: err => {
        this.deletingId.set(null);
        this.toast.error(err.status === 409
          ? 'This category still has products. Move or delete them first.'
          : apiErrorMessage(err));
      }
    });
  }
}