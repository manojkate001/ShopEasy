import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="p-5 mb-4 bg-light rounded-3">
      <h1 class="display-6">Welcome to the Shop</h1>
      <p class="lead">Browse products, add them to your cart and pay securely.</p>
      <a class="btn btn-primary" routerLink="/products">Browse products</a>
    </div>

    <div class="alert" [class.alert-success]="ok()" [class.alert-danger]="!ok()">
      Backend status: {{ status() }}
    </div>

    
  `
})
export class HomeComponent {
  private http = inject(HttpClient);
  status = signal('checking...');
  ok = signal(false);

  constructor() {
    this.http.get(`${environment.apiUrl}/health`, { responseType: 'text' }).subscribe({
      next: msg => { this.status.set(msg); this.ok.set(true); },
      error: () => { this.status.set('cannot reach the API (is Spring Boot running on port 8080?)'); this.ok.set(false); }
    });
  }

  
}