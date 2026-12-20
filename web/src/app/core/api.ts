import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DomicilioDto, MarcacionAdminDto, TecnicoDto, PaginaDto, PlanAdminDto, ResultadoRango, ResultadoRevision,
  SolicitudDomicilio, SolicitudPlan, SolicitudPlanCambio, SolicitudRango,
} from './modelos';

/**
 * Todas las llamadas a la API en un solo lugar. Las pantallas no escriben URLs: piden «planes(...)» o «revisar(...)».
 * Cada método devuelve una Promise (se usa con async/await) en vez del Observable de RxJS, porque son peticiones de
 * una sola respuesta; así las pantallas quedan más fáciles de leer.
 */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  // ---- Domicilios ----
  domicilios = () => firstValueFrom(this.http.get<DomicilioDto[]>('/api/domicilios'));
  crearDomicilio = (solicitud: SolicitudDomicilio) => firstValueFrom(this.http.post<DomicilioDto>('/api/domicilios', solicitud));

  // ---- Planes (asignación de rutas) ----
  tecnicos = () => firstValueFrom(this.http.get<TecnicoDto[]>('/api/planes-semanales/tecnicos'));

  planes(desde: string, hasta: string, pagina: number) {
    const params = new HttpParams().set('desde', desde).set('hasta', hasta).set('pagina', pagina);
    return firstValueFrom(this.http.get<PaginaDto<PlanAdminDto>>('/api/planes-semanales', { params }));
  }

  crearPlan = (s: SolicitudPlan) => firstValueFrom(this.http.post<PlanAdminDto>('/api/planes-semanales', s));
  rango = (s: SolicitudRango) => firstValueFrom(this.http.post<ResultadoRango>('/api/planes-semanales/rango', s));
  actualizarPlan = (id: number, cambio: SolicitudPlanCambio) =>
    firstValueFrom(this.http.put<PlanAdminDto>(`/api/planes-semanales/${id}`, cambio));
  eliminarPlan = (id: number) => firstValueFrom(this.http.delete<void>(`/api/planes-semanales/${id}`));

  // ---- Marcaciones (bandeja de revisión) ----
  porRevisar = (pagina: number) =>
    firstValueFrom(this.http.get<PaginaDto<MarcacionAdminDto>>('/api/marcaciones/por-revisar', { params: { pagina } }));

  /** La foto exige el token, y un `<img src>` no puede enviar cabeceras: se descarga como archivo y se muestra desde memoria. */
  foto = (id: number) => firstValueFrom(this.http.get(`/api/marcaciones/${id}/foto`, { responseType: 'blob' }));

  revisar = (id: number, resultado: 'OK' | 'SOSPECHOSA') =>
    firstValueFrom(this.http.put<ResultadoRevision>(`/api/marcaciones/${id}/revisar`, { resultado }));
}

/** El mensaje legible de un error de la API (la API responde siempre `{ exito: false, mensaje }`). */
export function mensajeDe(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { mensaje?: string } | null;
    if (cuerpo?.mensaje) return cuerpo.mensaje;
    if (error.status === 0) return 'No se pudo conectar con el servidor';
    if (error.status === 429) return 'Demasiados intentos. Espera un minuto';
    return `Error ${error.status}`;
  }
  return 'Ocurrió un error inesperado';
}
