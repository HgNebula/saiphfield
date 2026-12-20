import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Sesion } from './sesion';

/**
 * Un interceptor es un «filtro» por el que pasa CADA petición HTTP de la aplicación. Este hace dos cosas:
 *  1. Agrega la cabecera `Authorization: Bearer <token>` a las llamadas a la API (así ningún componente tiene que acordarse).
 *  2. Si el servidor responde 401 (token vencido o inválido) cierra la sesión y manda al login.
 */
export const interceptorAuth: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(Sesion);
  const token = sesion.token();

  const conToken = token && peticion.url.startsWith('/api')
    ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : peticion;

  return siguiente(conToken).pipe(
    catchError((error: unknown) => {
      // Un 401 en el login significa «clave mala», no «sesión vencida»: ahí no hay que cerrar nada.
      const esLogin = peticion.url.endsWith('/login');
      if (error instanceof HttpErrorResponse && error.status === 401 && !esLogin) sesion.salir();
      return throwError(() => error);
    }),
  );
};
