import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { apiErrorMessage, apiFieldErrors } from '../../core/utils/api-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="row justify-content-center">
      <div class="col-md-6 col-lg-5">
        <h2 class="mb-3">Register</h2>

        @if (error()) {
          <div class="alert alert-danger">
            {{ error() }}
            @if (fieldErrors().length) {
              <ul class="mb-0 mt-1">
                @for (e of fieldErrors(); track e) { <li>{{ e }}</li> }
              </ul>
            }
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="mb-3">
            <label class="form-label" for="name">Name</label>
            <input id="name" class="form-control" formControlName="name" [class.is-invalid]="invalid('name')">
            <div class="invalid-feedback">Name is required</div>
          </div>
          <div class="mb-3">
            <label class="form-label" for="email">Email</label>
            <input id="email" type="email" class="form-control" formControlName="email"
                   autocomplete="username" [class.is-invalid]="invalid('email')">
            <div class="invalid-feedback">Enter a valid email</div>
          </div>
          <div class="mb-3">
            <label class="form-label" for="password">Password</label>
            <input id="password" type="password" class="form-control" formControlName="password"
                   autocomplete="new-password" [class.is-invalid]="invalid('password')">
            <div class="invalid-feedback">At least 8 characters</div>
          </div>
          <div class="mb-3">
            <label class="form-label" for="confirm">Confirm password</label>
            <input id="confirm" type="password" class="form-control" formControlName="confirm"
                   autocomplete="new-password"
                   [class.is-invalid]="invalid('confirm') || (form.hasError('mismatch') && form.controls.confirm.touched)">
            <div class="invalid-feedback">Passwords must match</div>
          </div>
          <button class="btn btn-primary w-100" type="submit" [disabled]="loading()">
            {{ loading() ? 'Creating account...' : 'Register' }}
          </button>
        </form>

        <p class="mt-3 text-center">Already registered? <a routerLink="/login">Login</a></p>
      </div>
    </div>`
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  error = signal('');
  fieldErrors = signal<string[]>([]);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['', Validators.required]
  }, {
    validators: (g: AbstractControl) =>
      g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true }
  });

  invalid(name: 'name' | 'email' | 'password' | 'confirm'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.fieldErrors.set([]);
    const { name, email, password } = this.form.getRawValue();

    // the backend returns a token on register, so the user is logged in straight away
    this.auth.register(name, email, password).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: err => {
        this.error.set(apiErrorMessage(err));
        this.fieldErrors.set(apiFieldErrors(err));
        this.loading.set(false);
      }
    });
  }
}