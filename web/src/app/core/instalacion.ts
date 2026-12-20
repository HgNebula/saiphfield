import { Injectable, signal } from '@angular/core';
import { DEMO } from '../../entorno';

/** El evento (todavía no estándar) con el que Chrome ofrece instalar la web como app. */
interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CLAVE_OCULTO = 'saiphfield.instalar.oculto';

/** ¿La web ya está corriendo como app instalada (sin barra del navegador)? */
export function estaInstalada(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true // iOS
  );
}

/**
 * Instalar la web como app desde el link.
 *
 *  - Android / Chrome: el navegador lanza `beforeinstallprompt` cuando la web cumple los requisitos (HTTPS, manifiesto,
 *    service worker). Se guarda el evento y se dispara cuando la persona toca nuestro botón «Instalar». Chrome construye un
 *    paquete propio (WebAPK): queda con ícono en el cajón de apps, a pantalla completa y con su propia entrada en ajustes.
 *  - iPhone / Safari: NO existe ese evento ni botón posible. Solo se puede explicar el camino manual
 *    (Compartir → «Agregar a pantalla de inicio»).
 *
 * Este servicio se crea al arrancar la app (lo inyecta `App`) porque el evento puede llegar muy temprano.
 */
@Injectable({ providedIn: 'root' })
export class Instalacion {
  private evento: EventoInstalar | null = null;

  /** El navegador ya permite instalar con un solo toque. */
  readonly puedeInstalar = signal(false);
  readonly instalada = signal(estaInstalada());
  readonly esIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  readonly oculto = signal(this.leerOculto());

  constructor() {
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // evita la mini-barra automática: se ofrece desde nuestra pantalla
      this.evento = e as EventoInstalar;
      this.puedeInstalar.set(true);
    });
    addEventListener('appinstalled', () => {
      this.instalada.set(true);
      this.puedeInstalar.set(false);
      this.evento = null;
    });
    matchMedia('(display-mode: standalone)').addEventListener('change', () => this.instalada.set(estaInstalada()));
  }

  /** Muestra el diálogo de instalación del navegador. */
  async instalar(): Promise<'aceptada' | 'rechazada' | 'no-disponible'> {
    if (!this.evento) return 'no-disponible';
    const evento = this.evento;
    this.evento = null; // el evento solo se puede usar una vez
    this.puedeInstalar.set(false);
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    return outcome === 'accepted' ? 'aceptada' : 'rechazada';
  }

  /** Para el banner: ofrecer instalar si todavía no está instalada y la persona no lo descartó. */
  deberiaOfrecer(): boolean {
    if (DEMO) return false; // la demo del portafolio no se instala
    return !this.instalada() && !this.oculto() && (this.puedeInstalar() || this.esIos);
  }

  ocultarBanner(): void {
    this.oculto.set(true);
    try {
      localStorage.setItem(CLAVE_OCULTO, '1');
    } catch {
      /* ignorado */
    }
  }

  private leerOculto(): boolean {
    try {
      return localStorage.getItem(CLAVE_OCULTO) === '1';
    } catch {
      return false;
    }
  }
}
