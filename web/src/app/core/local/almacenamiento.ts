import { Injectable, signal } from '@angular/core';

/**
 * Riesgo 1: el navegador PUEDE borrar IndexedDB (poco espacio, «borrar datos», semanas sin abrir la web). Por eso:
 *  - se pide almacenamiento PERSISTENTE (`navigator.storage.persist()`): el navegador ya no lo borra por su cuenta
 *    (Chrome lo concede casi siempre a una PWA instalada o muy usada; Firefox pregunta al usuario);
 *  - se muestra si se concedió y cuánto espacio se usa, para que la pantalla de envíos pueda avisar.
 */
@Injectable({ providedIn: 'root' })
export class Almacenamiento {
  /** `null` mientras no se sabe; `false` = el navegador puede borrar los datos si le hace falta espacio. */
  readonly persistente = signal<boolean | null>(null);
  readonly usadoMb = signal<number | null>(null);
  readonly cuotaMb = signal<number | null>(null);

  async iniciar(): Promise<void> {
    const almacen = typeof navigator === 'undefined' ? undefined : navigator.storage;
    if (!almacen) return this.persistente.set(false);
    try {
      let ya = (await almacen.persisted?.()) ?? false;
      if (!ya) ya = (await almacen.persist?.()) ?? false;
      this.persistente.set(ya);
      const e = await almacen.estimate?.();
      if (e?.usage != null) this.usadoMb.set(Math.round((e.usage / 1_048_576) * 10) / 10);
      if (e?.quota != null) this.cuotaMb.set(Math.round(e.quota / 1_048_576));
    } catch {
      this.persistente.set(false);
    }
  }
}
