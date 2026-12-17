import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category, CategoryRequest, PageResponse, Product, ProductRequest } from '../models/models';


export interface ProductQuery {
  keyword?: string | null;
  categoryId?: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  page: number;
  size: number;
  sortBy: string;
  direction: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  search(q: ProductQuery): Observable<PageResponse<Product>> {
    let params = new HttpParams()
      .set('page', q.page)
      .set('size', q.size)
      .set('sortBy', q.sortBy)
      .set('direction', q.direction);

    const keyword = q.keyword?.trim();
    if (keyword) params = params.set('keyword', keyword);
    if (q.categoryId != null) params = params.set('categoryId', q.categoryId);
    if (q.minPrice != null) params = params.set('minPrice', q.minPrice);
    if (q.maxPrice != null) params = params.set('maxPrice', q.maxPrice);

    return this.http.get<PageResponse<Product>>(`${this.base}/products`, { params });
  }

  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.base}/categories`);
  }

    create(body: ProductRequest): Observable<Product> {
    return this.http.post<Product>(`${this.base}/products`, body);
  }

  update(id: number, body: ProductRequest): Observable<Product> {
    return this.http.put<Product>(`${this.base}/products/${id}`, body);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/products/${id}`);
  }

  createCategory(body: CategoryRequest): Observable<Category> {
    return this.http.post<Category>(`${this.base}/categories`, body);
  }

  updateCategory(id: number, body: CategoryRequest): Observable<Category> {
    return this.http.put<Category>(`${this.base}/categories/${id}`, body);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }
}