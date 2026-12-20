import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Instalacion } from '../../core/instalacion';

/**
 * La página que se le pasa al técnico por WhatsApp/correo: `https://…/instalar`. No pide sesión.
 * Reemplaza al «link del APK»: se instala UNA vez y las actualizaciones llegan solas.
 */
@Component({
  selector: 'app-instalar',
  imports: [RouterLink],
  template: `
    <main class="instalar">
      <div class="vidrio-denso caja">
        <img src="icons/icon-192x192.png" width="84" height="84" alt="" />
        <h1>SaiphField</h1>

        @if (inst.instalada()) {
          <p class="lead">Ya la tienes instalada.</p>
          <p>Ábrela desde el ícono «SaiphField» de tu pantalla de inicio o de tus aplicaciones.</p>
          <a class="btn" routerLink="/login">Continuar aquí</a>
        } @else {
          <p class="lead">Instala la app en tu teléfono</p>
          <p>Se instala una sola vez. Cuando haya mejoras se actualiza sola, sin descargar nada más.</p>

          @if (inst.puedeInstalar()) {
            <button class="btn btn-primario grande" (click)="instalar()">Instalar la app</button>
          } @else if (inst.esIos) {
            <ol class="pasos">
              <li>Abre este link en <b>Safari</b>.</li>
              <li>Toca el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li>
              <li>Elige <b>«Agregar a pantalla de inicio»</b> y toca <b>Agregar</b>.</li>
            </ol>
          } @else {
            <ol class="pasos">
              <li>Abre este link en <b>Chrome</b>.</li>
              <li>Toca el menú <b>⋮</b> (arriba a la derecha).</li>
              <li>Elige <b>«Instalar aplicación»</b> (o «Agregar a pantalla de inicio»).</li>
            </ol>
            <p class="pequeno">Si ya lo intentaste y no aparece, espera unos segundos con la página abierta y vuelve a mirar el menú.</p>
          }

          @if (resultado()) {
            <p class="aviso-res">{{ resultado() }}</p>
          }
          <a class="enlace" routerLink="/login">Prefiero seguir en el navegador</a>
        }
      </div>
    </main>
  `,
  styles: `
    .instalar { min-height: 100dvh; display: grid; place-items: center; padding: 20px; }
    .caja { width: 100%; max-width: 400px; display: grid; justify-items: center; gap: 12px; padding: 32px 26px; border-radius: 30px; text-align: center; }
    img { border-radius: 22px; box-shadow: 0 10px 24px -8px rgba(217, 27, 36, 0.5); }
    h1 { font-size: 2rem; letter-spacing: -0.05em; }
    .lead { font-size: 1.15rem; font-weight: 800; letter-spacing: -0.02em; color: var(--texto); }
    p { margin: 0; color: var(--suave); }
    .pasos { margin: 0; padding-left: 20px; text-align: left; color: var(--suave); display: grid; gap: 8px; }
    .grande { width: 100%; padding: 14px; font-size: 16px; }
    .pequeno { font-size: 13px; }
    .aviso-res { font-weight: 700; color: var(--ok); }
    .enlace { font-size: 13px; color: var(--suave); }
  `,
})
export class Instalar {
  protected readonly inst = inject(Instalacion);
  protected readonly resultado = signal<string | null>(null);

  protected async instalar(): Promise<void> {
    const r = await this.inst.instalar();
    this.resultado.set(r === 'aceptada' ? 'Instalando… búscala en tus aplicaciones como «SaiphField».' : r === 'rechazada' ? 'Cancelaste la instalación. Puedes intentarlo cuando quieras.' : null);
  }
}
