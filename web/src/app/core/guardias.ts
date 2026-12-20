import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Rol } from './modelos';
import { Sesion } from './sesion';

/**
 * Una guardia decide si se puede ENTRAR a una ruta. Si no, devuelve a dónde redirigir.
 * IMPORTANTE: esto es solo comodidad (no mostrar pantallas que no te corresponden). La protección real está en la API:
 * aunque alguien se saltara la guardia, el servidor respondería 403 a cada petición del panel si el rol no es el correcto.
 */
export const soloRoles = (...roles: Rol[]): CanActivateFn => () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  const usuario = sesion.usuario();

  if (!usuario) return router.createUrlTree(['/login']);
  return roles.includes(usuario.rol) ? true : router.createUrlTree([sesion.rutaInicial()]);
};
