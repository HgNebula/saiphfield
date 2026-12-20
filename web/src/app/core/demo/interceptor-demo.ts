import { HttpErrorResponse, HttpHeaders, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { defer } from 'rxjs';

/**
 * Interceptor de la DEMO. Va al final de la cadena (después de `interceptorAuth`, que ya puso el token) y, en vez de
 * dejar que la petición salga a la red, la responde el «servidor» que corre dentro del navegador (servidor-demo.ts,
 * con SQLite en WebAssembly). Para el resto de la app es indistinguible de la API real: llega un `HttpResponse` o un
 * `HttpErrorResponse` con el mismo `{ exito: false, mensaje }`.
 *
 * Todo lo que no empieza con `/api` (mapas, rutas de OSRM, archivos) sigue su camino normal.
 */
export const interceptorDemo: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith('/api')) return siguiente(peticion);

  return defer(async () => {
    // El servidor de demo se carga la primera vez que se usa (import dinámico: su código y el .wasm de SQLite no
    // pesan en la carga inicial).
    const { atender, ErrorApi } = await import('./servidor-demo');
    await new Promise((ok) => setTimeout(ok, 120 + Math.random() * 180)); // un poco de «latencia» para que se sienta real
    const cabeceras = new HttpHeaders({ date: new Date().toUTCString() }); // PlanDelDia mide el desfase del reloj con esta cabecera
    try {
      const r = await atender(peticion);
      return new HttpResponse({ status: r.estado, body: r.cuerpo, headers: cabeceras, url: peticion.url });
    } catch (e) {
      const estado = e instanceof ErrorApi ? e.estado : 500;
      const mensaje = e instanceof ErrorApi ? e.message : 'Error interno del servidor';
      if (!(e instanceof ErrorApi)) console.error('[demo]', e);
      throw new HttpErrorResponse({ status: estado, error: { exito: false, mensaje }, headers: cabeceras, url: peticion.url });
    }
  });
};
