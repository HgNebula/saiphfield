import { Injectable, computed, inject, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { VERSION_APP } from './version';
import { DEMO } from '../../entorno';

/**
 * Actualizaciones de la app. Dos niveles:
 *
 *  1. OPCIONAL («Hay una versión nueva»): el *service worker* (un programa que el navegador guarda en el teléfono y que
 *     decide qué archivos servir) compara cada tanto el `ngsw.json` publicado con el que tiene. Si cambió, baja los
 *     archivos nuevos EN SEGUNDO PLANO y avisa «VERSION_READY». No se aplica sola a mitad de una pantalla (podría romper lo
 *     que la persona está haciendo): se muestra el aviso y, al tocar «Actualizar», se recarga ya con lo nuevo.
 *
 *  2. OBLIGATORIA («Necesitas actualizar»): la API dice cuál es la versión mínima (`GET /api/version`). Si la de este
 *     teléfono es menor, se bloquea la pantalla hasta actualizar. Es lo que hace el ForceUpdateChecker de la app Android.
 *     Solo se puede saber CON conexión: sin ella la app sigue funcionando con lo que tiene (un técnico sin señal no
 *     debe quedarse sin poder marcar), y el bloqueo aparece apenas vuelve la red. La cola de marcaciones NO se toca:
 *     actualizar no borra IndexedDB, y las marcaciones pendientes se siguen enviando.
 *
 * No hay APK, ni «orígenes desconocidos», ni enlace nuevo que pasar: basta con publicar la web.
 */
@Injectable({ providedIn: 'root' })
export class Actualizacion {
  private readonly sw = inject(SwUpdate);

  readonly hayVersionNueva = signal(false);
  readonly actualizando = signal(false);
  /** El servidor exige una versión más nueva que la instalada. */
  readonly obligatoria = signal(false);
  readonly mensajeObligatoria = signal<string | null>(null);
  /** Se intentó actualizar pero todavía no hay nada nuevo descargable (p. ej. aún no se publicó, o no hay red). */
  readonly sinNovedad = signal(false);
  readonly versionInstalada = VERSION_APP;
  /** Hay que mostrar el bloqueo (obligatoria) o el aviso discreto (opcional). */
  readonly bloqueada = computed(() => this.obligatoria());

  constructor() {
    // En desarrollo (`ng serve`) el service worker está apagado a propósito: no hay nada que vigilar.
    if (this.sw.isEnabled) {
      this.sw.versionUpdates
        .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
        .subscribe(() => this.hayVersionNueva.set(true));

      // Una versión corrupta en el caché no tiene arreglo: se recarga para bajarla limpia.
      this.sw.unrecoverable.subscribe(() => location.reload());
    }

    // Se busca al abrir, cada 30 minutos y cada vez que se vuelve a la app desde otra (un técnico la deja abierta todo el día).
    void this.buscar();
    setInterval(() => void this.buscar(), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.buscar();
    });
    addEventListener('online', () => void this.buscar());
  }

  private async buscar(): Promise<void> {
    await Promise.all([this.buscarVersionNueva(), this.consultarMinima()]);
  }

  private async buscarVersionNueva(): Promise<void> {
    if (!this.sw.isEnabled) return;
    try {
      await this.sw.checkForUpdate();
    } catch {
      /* sin conexión: se vuelve a intentar en la próxima ocasión */
    }
  }

  /** Pregunta a la API la versión mínima. Sin red o con error NO bloquea nada: solo se bloquea con una respuesta clara. */
  private async consultarMinima(): Promise<void> {
    if (DEMO) return; // en la demo no hay servidor al que preguntar
    try {
      const r = await fetch('/api/version', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const { versionMinima, mensaje } = (await r.json()) as { versionMinima: number; mensaje: string | null };
      this.obligatoria.set(Number.isFinite(versionMinima) && VERSION_APP < versionMinima);
      this.mensajeObligatoria.set(mensaje);
    } catch {
      /* sin conexión: se conserva lo último que se supo */
    }
  }

  /** Aplica la versión ya descargada y recarga. Si aún no hay ninguna, lo dice (en vez de recargar en vano). */
  async actualizar(): Promise<void> {
    this.actualizando.set(true);
    this.sinNovedad.set(false);
    try {
      if (!this.hayVersionNueva() && this.sw.isEnabled) {
        // La persona toca «Actualizar» en el bloqueo antes de que el service worker haya bajado nada: se busca ahora.
        const hay = await this.sw.checkForUpdate();
        if (!hay) {
          this.sinNovedad.set(true);
          return;
        }
        // Se detectó una versión: se espera (hasta 20 s) a que termine de bajar los archivos antes de aplicarla.
        for (let i = 0; i < 40 && !this.hayVersionNueva(); i++) await new Promise((ok) => setTimeout(ok, 500));
        if (!this.hayVersionNueva()) {
          this.sinNovedad.set(true);
          return;
        }
      }
      if (this.sw.isEnabled) await this.sw.activateUpdate();
      location.reload();
    } catch {
      this.sinNovedad.set(true);
    } finally {
      this.actualizando.set(false);
    }
  }
}
