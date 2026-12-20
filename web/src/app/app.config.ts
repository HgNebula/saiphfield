import { ApplicationConfig, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { interceptorAuth } from './core/interceptor-auth';
import { provideServiceWorker } from '@angular/service-worker';
import { DEMO, interceptoresDemo } from '../entorno';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // En la demo (publicada como archivos estáticos en GitHub Pages) las rutas van con # para que recargar no dé 404
    provideRouter(routes, ...(DEMO ? [withHashLocation()] : [])),
    // El interceptor agrega el token a cada petición y cierra la sesión si el servidor responde 401.
    // En la demo se suma, al final, el que responde las peticiones /api dentro del navegador (ver entorno.demo.ts).
    provideHttpClient(withInterceptors([interceptorAuth, ...interceptoresDemo])),
    provideServiceWorker('sw-sync.js', { // sw-sync.js = ngsw-worker.js + envío en segundo plano (ver public/sw-sync.js)
      enabled: !isDevMode() && !DEMO, // la demo no usa service worker: su envío en segundo plano iría a una API que no existe
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
