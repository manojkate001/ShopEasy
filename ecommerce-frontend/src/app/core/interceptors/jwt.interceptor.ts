import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  const isOurApi = req.url.startsWith(environment.apiUrl);
  const isPublicAuth = req.url.includes('/auth/login') || req.url.includes('/auth/register');

  if (token && isOurApi && !isPublicAuth) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req);
};