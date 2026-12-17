import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AppState } from './app-state';

/** لازم يكون مسجّل دخول، وإلا يروح لصفحة الدخول ويرجع بعدها */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(AppState).user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

/** مسجّل دخول أو زائر، وإلا يروح لصفحة الدخول */
export const browseGuard: CanActivateFn = (_route, state) =>
  inject(AppState).canBrowse()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

export const adminGuard: CanActivateFn = (route, state) => {
  const app = inject(AppState);
  if (!app.user()) return authGuard(route, state);
  return app.isAdmin() ? true : inject(Router).createUrlTree(['/map']);
};

/** صفحة الدخول للي مش مسجّل بس */
export const guestGuard: CanActivateFn = () =>
  inject(AppState).user() ? inject(Router).createUrlTree(['/map']) : true;
