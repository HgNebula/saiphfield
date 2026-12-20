import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { mensajeDe } from '../api';
import { MarcacionRespuesta } from '../modelos';
import { Sesion } from '../sesion';
import { MarcacionEnCola } from './db';
import { BASE_LOCAL, PlanDelDia } from './plan-local';

export interface NuevaMarcacion {
  planId: number;
  domicilioId: number;
  domicilioNombre: string;
  tipo: 'ENTRADA' | 'SALIDA';
  latitud: number;
  longitud: number;
  precisionMetros: number | null;
  justificacion: string | null;
  foto: Blob;
}

/** Cuánto se conserva en el teléfono una marcación ya enviada (solo para mostrar el historial reciente). */
const DIAS_DE_HISTORIAL = 3;

/**
 * Qué hacer con un fallo al enviar (riesgos 3 y 4):
 *  - `reintentar`: no es culpa de la marcación (sin red, servidor caído, límite de peticiones, sesión vencida).
 *    Queda `PENDIENTE_ENVIO` y se prueba de nuevo más tarde. NUNCA se borra.
 *  - `rechazada`: el servidor la entendió y la rechazó (400/403/404/409...: p. ej. el coordinador quitó la visita). Pasa a
 *    `ERROR` con el motivo visible; el técnico conserva foto y coordenadas.
 */
export function clasificarFallo(error: unknown): 'reintentar' | 'rechazada' {
  if (!(error instanceof HttpErrorResponse)) return 'reintentar';
  const s = error.status;
  if (s === 0 || s === 401 || s === 408 || s === 429 || s >= 500) return 'reintentar';
  return 'rechazada';
}

/**
 * La cola de marcaciones. Garantías:
 *  1. Marcar SIEMPRE se guarda primero en IndexedDB (`PENDIENTE_ENVIO`); enviar es un segundo paso que puede fallar.
 *  2. Reenviar es seguro: cada marcación lleva su `clienteId` (GUID) y el servidor responde igual si ya la tenía.
 *     Por eso, si la app muere a mitad de un envío, al abrir se vuelve a intentar sin miedo a duplicar.
 *  3. Se envían en orden de captura y, ante un fallo de red, se corta (no se martilla al servidor).
 *  4. Android puede dormir la web y Background Sync no existe en todos los navegadores (riesgo 7): no se depende de él.
 *     Se reintenta al abrir la app, al volver la conexión, al volver a la pestaña, cada minuto y con el botón «Enviar».
 */
@Injectable({ providedIn: 'root' })
export class Cola {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(Sesion);
  private readonly db = inject(BASE_LOCAL);
  private readonly plan = inject(PlanDelDia);

  /** Marcaciones del usuario actual (sin la foto en memoria más de lo necesario: son Blobs, Dexie los trae como referencias). */
  readonly items = signal<MarcacionEnCola[]>([]);
  readonly sinEnviar = computed(() => this.items().filter((m) => m.estado === 'PENDIENTE_ENVIO' || m.estado === 'ENVIANDO'));
  readonly conError = computed(() => this.items().filter((m) => m.estado === 'ERROR'));
  readonly enviando = signal(false);
  /** Hace cuántos ms espera la marcación sin enviar más antigua (para avisar si pasan horas). */
  readonly antiguaMs = computed(() => {
    const t = this.sinEnviar().map((m) => new Date(m.capturadoEn).getTime());
    return t.length ? Date.now() - Math.min(...t) : 0;
  });

  constructor() {
    // El token de la sesión se copia a IndexedDB para que el service worker pueda enviar en segundo plano con la app
    // cerrada (un worker no puede leer localStorage). Al cerrar sesión se BORRA: sin sesión no se envía nada.
    effect(() => {
      const token = this.sesion.token();
      const usuario = this.sesion.usuario()?.username;
      if (token && usuario) void this.db.meta.put({ clave: 'sesion', valor: { token, usuario } });
      else void this.db.meta.delete('sesion');
    });
  }

  private iniciada = false;
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private readonly alVolverLaRed = () => void this.sincronizar();
  private readonly alVolverALaApp = () => {
    if (document.visibilityState === 'visible') void this.sincronizar();
  };

  private get usuario(): string | null {
    return this.sesion.usuario()?.username ?? null;
  }

  /**
   * Si la app murió durante un envío, esas marcaciones quedaron «ENVIANDO» para siempre: se devuelven a la cola.
   * Es seguro reenviarlas: llevan su `clienteId` y el servidor ignora los duplicados.
   */
  async recuperarInterrumpidas(): Promise<void> {
    await this.db.cola.where('estado').equals('ENVIANDO').modify({ estado: 'PENDIENTE_ENVIO' });
  }

  /** Se llama una vez al abrir la zona del técnico. */
  async iniciar(): Promise<void> {
    if (this.iniciada) {
      // Otra persona pudo entrar en el mismo teléfono: se relee la cola del usuario actual.
      await this.recargar();
      void this.sincronizar();
      return;
    }
    this.iniciada = true;
    await this.recuperarInterrumpidas();
    await this.limpiarHistorial();
    await this.recargar();

    addEventListener('online', this.alVolverLaRed);
    document.addEventListener('visibilitychange', this.alVolverALaApp);
    this.temporizador = setInterval(() => void this.sincronizar(), 60_000);
    void this.sincronizar();
  }

  detener(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    removeEventListener('online', this.alVolverLaRed);
    document.removeEventListener('visibilitychange', this.alVolverALaApp);
    this.temporizador = null;
    this.iniciada = false;
  }

  async recargar(): Promise<void> {
    const usuario = this.usuario;
    if (!usuario) return this.items.set([]);
    const filas = await this.db.cola.where('usuario').equals(usuario).sortBy('capturadoEn');
    this.items.set(filas);
  }

  /** Guarda una marcación en el teléfono y dispara el envío. Devuelve cuando YA está a salvo en IndexedDB. */
  async encolar(datos: NuevaMarcacion): Promise<MarcacionEnCola> {
    const usuario = this.usuario;
    if (!usuario) throw new Error('No hay sesión');
    const marcacion: MarcacionEnCola = {
      ...datos,
      clienteId: crypto.randomUUID(),
      usuario,
      capturadoEn: new Date().toISOString(),
      estado: 'PENDIENTE_ENVIO',
      intentos: 0,
      ultimoError: null,
      resultado: null,
    };
    await this.db.cola.add(marcacion);
    await this.recargar();
    void this.registrarEnvioEnSegundoPlano(); // por si la persona cierra la app antes de que haya red
    void this.sincronizar();
    return marcacion;
  }

  /** Envía lo pendiente. Nunca lanza: los fallos quedan anotados en cada marcación. */
  async sincronizar(): Promise<void> {
    const usuario = this.usuario;
    if (!usuario || this.enviando()) return;
    this.enviando.set(true);
    let hayExitos = false;
    try {
      const pendientes = (await this.db.cola.where('usuario').equals(usuario).sortBy('capturadoEn')).filter(
        (m) => m.estado === 'PENDIENTE_ENVIO',
      );
      for (const m of pendientes) {
        await this.db.cola.update(m.clienteId, { estado: 'ENVIANDO' });
        await this.recargar();
        try {
          const r = await firstValueFrom(this.http.post<MarcacionRespuesta>('/api/mobile/marcaciones', this.formulario(m)));
          await this.db.cola.update(m.clienteId, {
            estado: 'ENVIADA',
            via: 'pagina',
            intentos: m.intentos + 1,
            ultimoError: null,
            resultado: { validada: r.validada, distanciaMetros: r.distanciaMetros, mensaje: r.mensaje, relojSospechoso: r.relojSospechoso },
          });
          hayExitos = true;
        } catch (e) {
          const rechazada = clasificarFallo(e) === 'rechazada';
          await this.db.cola.update(m.clienteId, {
            estado: rechazada ? 'ERROR' : 'PENDIENTE_ENVIO',
            intentos: m.intentos + 1,
            ultimoError: e instanceof HttpErrorResponse && e.status === 401 ? 'Tu sesión venció. Vuelve a entrar: la marcación sigue guardada.' : mensajeDe(e),
          });
          // Sin red (o sesión vencida / servidor caído): el resto fallaría igual. Se corta y se reintenta más tarde.
          if (!rechazada) break;
        }
      }
    } finally {
      this.enviando.set(false);
      await this.recargar();
    }
    if (hayExitos) await this.plan.refrescar(); // el servidor ya tiene las marcaciones: se baja el estado real de las visitas
  }


  /**
   * Le pide al navegador que despierte el service worker cuando haya internet, aunque la app esté cerrada (ver
   * public/sw-sync.js). Si el navegador no lo soporta (Safari, Firefox, o en desarrollo sin service worker) no pasa nada:
   * quedan las demás vías de reintento.
   */
  private async registrarEnvioEnSegundoPlano(): Promise<void> {
    try {
      const registro = (await navigator.serviceWorker?.ready) as (ServiceWorkerRegistration & { sync?: { register(t: string): Promise<void> } }) | undefined;
      await registro?.sync?.register('enviar-marcaciones');
    } catch {
      /* sin soporte o sin permiso */
    }
  }
  /** Devuelve una marcación rechazada a la cola (por si el coordinador ya corrigió el plan). */
  async reintentar(clienteId: string): Promise<void> {
    await this.db.cola.update(clienteId, { estado: 'PENDIENTE_ENVIO', ultimoError: null });
    await this.recargar();
    void this.sincronizar();
  }

  /** Borra una marcación rechazada. Solo se permite sobre las que están en ERROR: lo pendiente nunca se descarta. */
  async descartar(clienteId: string): Promise<void> {
    const m = await this.db.cola.get(clienteId);
    if (!m || m.estado !== 'ERROR') return;
    await this.db.cola.delete(clienteId);
    await this.recargar();
  }

  /**
   * Copia de seguridad (riesgo 1): un archivo JSON con TODAS las marcaciones sin enviar o con error, fotos incluidas
   * (como data URL). Si el navegador llegara a borrar los datos, esto es lo que se puede entregar al coordinador.
   */
  async exportar(): Promise<Blob> {
    const filas = this.items().filter((m) => m.estado !== 'ENVIADA');
    const completas = await Promise.all(
      filas.map(async (m) => ({ ...m, foto: await blobADataUrl(m.foto) })),
    );
    return new Blob([JSON.stringify({ exportadoEn: new Date().toISOString(), marcaciones: completas }, null, 2)], {
      type: 'application/json',
    });
  }

  private formulario(m: MarcacionEnCola): FormData {
    const f = new FormData();
    f.set('domicilioId', String(m.domicilioId));
    f.set('planId', String(m.planId));
    f.set('tipo', m.tipo);
    f.set('latitud', String(m.latitud)); // String(number) siempre usa punto decimal (la API exige cultura invariante)
    f.set('longitud', String(m.longitud));
    if (m.justificacion) f.set('justificacion', m.justificacion);
    f.set('clienteId', m.clienteId);
    f.set('capturadoEn', m.capturadoEn);
    f.set('foto', m.foto, 'foto.jpg');
    return f;
  }

  private async limpiarHistorial(): Promise<void> {
    const limite = new Date(Date.now() - DIAS_DE_HISTORIAL * 86_400_000).toISOString();
    await this.db.cola.where('estado').equals('ENVIADA').and((m) => m.capturadoEn < limite).delete();
  }
}

function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result as string);
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(blob);
  });
}
