import {HttpInterceptorFn} from '@angular/common/http';
import {inject} from '@angular/core';
import {from, switchMap} from 'rxjs';
import {AuthService} from './auth';

const PROTECTED_APIS = ['/CREDIT-SERVICE/', '/NOTIFICATION-SERVICE/', '/EBANK-SERVICE/', '/CUSTOMER-SERVICE/', '/EBANK-BOT/'];

/** Ajoute le jeton Bearer aux appels vers les API protegees (credits, notifications, comptes, chat). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!PROTECTED_APIS.some(api => req.url.includes(api))) return next(req);
  const auth = inject(AuthService);
  return from(auth.token()).pipe(
    switchMap(token => next(token ? req.clone({setHeaders: {Authorization: `Bearer ${token}`}}) : req))
  );
};
