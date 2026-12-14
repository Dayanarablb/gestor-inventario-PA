import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

/** Exige sesión iniciada. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/login']);
};

/** Solo para la pantalla de login: si ya hay sesión, va al panel. */
export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/panel']) : true;
};

/** Exige al menos uno de los roles indicados en data.roles. */
export const rolGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const roles = (route.data['roles'] as string[] | undefined) ?? [];
  return roles.some(r => auth.hasRole(r)) ? true : inject(Router).createUrlTree(['/panel']);
};
