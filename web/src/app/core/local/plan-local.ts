import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hoyIso } from '../../shared/fechas';
import { PlanConDomicilioDto } from '../modelos';
import { Sesion } from '../sesion';
import { BaseLocal, PlanLocal } from './db';

/** La base local como dependencia inyectable: en las pruebas se reemplaza por una base con otro nombre. */
export const BASE_LOCAL = new InjectionToken<BaseLocal>('BASE_LOCAL', { providedIn: 'root', factory: () => new BaseLocal() });

/** Si el reloj del teléfono difiere más que esto del del servidor, se avisa (riesgo 8). La API marca «sospechoso» a partir de 5 min. */
export const DESFASE_MAXIMO_MS = 2 * 60 * 1000;

/**
 * El plan de hoy en el teléfono. Flujo: se LEE siempre de IndexedDB (instantáneo, funciona sin señal) y, si hay red,
 * se refresca desde la API en segundo plano. Así la pantalla nunca queda en blanco esperando al servidor.
 */
@Injectable({ providedIn: 'root' })
export class PlanDelDia {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(Sesion);
  private readonly db = inject(BASE_LOCAL);

  readonly visitas = signal<PlanLocal[]>([]);
  readonly cargado = signal(false);
  readonly actualizando = signal(false);
  /** Cuándo se bajó el plan por última vez (ms desde 1970), o null si nunca. */
  readonly ultimaSync = signal<number | null>(null);
  /** true si el último intento de refrescar no pudo hablar con el servidor. */
  readonly sinConexion = signal(false);
  /** Diferencia (reloj del teléfono - reloj del servidor) en ms, medida con la cabecera `Date` de la respuesta. */
  readonly desfaseReloj = signal(0);
  readonly relojDesfasado = computed(() => Math.abs(this.desfaseReloj()) > DESFASE_MAXIMO_MS);

  private get usuario(): string | null {
    return this.sesion.usuario()?.username ?? null;
  }

  /** Lee lo que hay guardado en el teléfono (no toca la red). */
  async cargarLocal(): Promise<void> {
    const usuario = this.usuario;
    if (!usuario) return;
    const filas = await this.db.plan.where('usuario').equals(usuario).and((p) => p.fecha === hoyIso()).toArray();
    this.visitas.set(filas.sort((a, b) => a.planId - b.planId));
    const meta = await this.db.meta.get(`ultimaSync|${usuario}`);
    this.ultimaSync.set((meta?.valor as number | undefined) ?? null);
    this.cargado.set(true);
  }

  /** Baja el plan de hoy y lo guarda. Un fallo de red NO es un error: se sigue mostrando lo guardado. */
  async refrescar(): Promise<boolean> {
    const usuario = this.usuario;
    if (!usuario) return false;
    this.actualizando.set(true);
    try {
      const respuesta = await firstValueFrom(
        this.http.get<PlanConDomicilioDto[]>('/api/mobile/plan-semanal/hoy', { observe: 'response' }),
      );
      const fechaServidor = respuesta.headers.get('date');
      if (fechaServidor) this.desfaseReloj.set(Date.now() - new Date(fechaServidor).getTime());

      const hoy = hoyIso();
      const filas: PlanLocal[] = (respuesta.body ?? []).map((p) => ({
        clave: `${usuario}|${p.planId}`,
        usuario,
        planId: p.planId,
        fecha: p.fechaPlaneada,
        estado: p.estado,
        salidaPendiente: p.salidaPendiente,
        domicilioId: p.domicilioId,
        codigo: p.codigo,
        nombre: p.nombre,
        ciudad: p.ciudad,
        direccion: p.direccion,
        latitud: p.latitud,
        longitud: p.longitud,
      }));
      const ahora = Date.now();
      // Todo en UNA transacción: o se guarda el plan completo o nada. Se descartan las visitas de días anteriores
      // y las que el coordinador quitó del plan de hoy.
      await this.db.transaction('rw', this.db.plan, this.db.meta, async () => {
        await this.db.plan.where('usuario').equals(usuario).and((p) => p.fecha !== hoy || !filas.some((f) => f.clave === p.clave)).delete();
        await this.db.plan.bulkPut(filas);
        await this.db.meta.put({ clave: `ultimaSync|${usuario}`, valor: ahora });
      });
      this.sinConexion.set(false);
      await this.cargarLocal();
      return true;
    } catch {
      this.sinConexion.set(true);
      return false;
    } finally {
      this.actualizando.set(false);
    }
  }
}
