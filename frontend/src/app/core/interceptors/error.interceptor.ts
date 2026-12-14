import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../ui/toast.service';

/** Manejo centralizado de errores HTTP: sesión vencida, permisos y servidor caído. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const toast = inject(ToastService);
  const esLogin = req.url.includes('/auth/login');

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !esLogin) {
        auth.logout();
        router.navigate(['/login']);
        toast.info('Sesión finalizada', 'Vuelve a iniciar sesión para continuar.');
      } else if (error.status === 403 && !esLogin) {
        toast.error('Acceso denegado', error.error?.message ?? 'Tu rol no tiene permisos para esta acción.');
      } else if (error.status === 0) {
        toast.error('Sin conexión con el servidor', 'Verifica que el backend esté en ejecución.');
      } else if (error.status >= 500 && error.status !== 503) {
        toast.error('Error del servidor', 'Ocurrió un problema inesperado. Intenta nuevamente.');
      }
      return throwError(() => error);
    })
  );
};
