import { Injectable, signal } from '@angular/core';
import { Punto } from '../../shared/geo';
import { DEMO } from '../../../entorno';

export interface Posicion extends Punto {
  /** Radio de incertidumbre en metros (menor = mejor). */
  precision: number;
  /** Cuándo se midió (ms desde 1970). */
  t: number;
}

export type EstadoGps = 'inactivo' | 'buscando' | 'ok' | 'denegado' | 'error';

/**
 * El GPS del navegador (`navigator.geolocation`). Funciona solo con HTTPS o `localhost`.
 * Varias pantallas lo necesitan a la vez (mapa y marcación): se cuenta cuántas lo usan y se apaga solo cuando ya no
 * lo usa nadie, para no gastar batería. Que el teléfono diga «estoy aquí» no es prueba de nada: la distancia
 * que cuenta la calcula el servidor.
 */
@Injectable({ providedIn: 'root' })
export class Gps {
  readonly posicion = signal<Posicion | null>(null);
  readonly estado = signal<EstadoGps>('inactivo');

  /** Modo demo: mientras sea true se ignora el GPS real y la posición la pone `inyectar` (recorrido simulado). */
  readonly simulando = signal(false);

  private usuarios = 0;
  private id: number | null = null;

  /** Empieza a seguir la posición. Devuelve la función que hay que llamar al terminar. */
  usar(): () => void {
    this.usuarios++;
    if (this.usuarios === 1) this.encender();
    let liberado = false;
    return () => {
      if (liberado) return;
      liberado = true;
      this.usuarios--;
      if (this.usuarios === 0) this.apagar();
    };
  }

  /** Solo para el modo demo: fija la posición a mano. */
  inyectar(lat: number, lng: number): void {
    this.simulando.set(true);
    this.posicion.set({ lat, lng, precision: 8, t: Date.now() });
    this.estado.set('ok');
  }

  /** Vuelve al GPS real. */
  dejarDeSimular(): void {
    this.simulando.set(false);
  }

  /** Vuelve a pedir permiso/posición (por ejemplo, después de que la persona activó el GPS). */
  reintentar(): void {
    if (this.usuarios > 0) {
      this.apagar();
      this.encender();
    }
  }

  private encender(): void {
    // Demo: no se pide permiso de ubicación; la posición la simula la pantalla (en el domicilio, lejos, o recorrido del mapa)
    if (DEMO) return void (this.estado() !== 'ok' && this.estado.set('buscando'));
    if (!('geolocation' in navigator)) return this.estado.set('error');
    if (this.estado() !== 'ok') this.estado.set('buscando');
    this.id = navigator.geolocation.watchPosition(
      (p) => {
        if (this.simulando()) return;
        this.posicion.set({ lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy, t: p.timestamp });
        this.estado.set('ok');
      },
      (e) => this.estado.set(e.code === e.PERMISSION_DENIED ? 'denegado' : 'error'),
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 },
    );
  }

  private apagar(): void {
    if (this.id !== null) navigator.geolocation.clearWatch(this.id);
    this.id = null;
    this.estado.set('inactivo');
  }
}
