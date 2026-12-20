import { Component, inject } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { componentesDemo } from '../entorno';
import { Actualizacion } from './core/actualizacion';
import { Avisos } from './core/avisos';
import { Instalacion } from './core/instalacion';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NgComponentOutlet],
  template: `
    <router-outlet />

    <!-- Solo en el build de demo: la etiqueta «DEMO» (en el build normal la lista está vacía) -->
    @for (c of extras; track $index) {
      <ng-container *ngComponentOutlet="c" />
    }

    <!-- Aviso OPCIONAL de versión nueva (barra de vidrio en la parte inferior) -->
    @if (actualizacion.hayVersionNueva() && !actualizacion.obligatoria()) {
      <div class="vidrio barra-version" role="status">
        <span>Hay una versión nueva de la aplicación.</span>
        <button class="btn btn-primario btn-chico" [disabled]="actualizacion.actualizando()" (click)="actualizacion.actualizar()">
          {{ actualizacion.actualizando() ? 'Actualizando…' : 'Actualizar' }}
        </button>
      </div>
    }

    <!-- Actualización OBLIGATORIA: bloquea la app hasta actualizar. Las marcaciones pendientes siguen a salvo en el teléfono. -->
    @if (actualizacion.obligatoria()) {
      <div class="bloqueo" role="alertdialog" aria-modal="true" aria-labelledby="bloqueo-titulo">
        <div class="vidrio-denso bloqueo-caja">
          <h1 id="bloqueo-titulo">Necesitas actualizar</h1>
          <p>
            {{ actualizacion.mensajeObligatoria() || 'Hay una versión más reciente de la aplicación y esta ya no se puede usar. Actualiza para continuar.' }}
          </p>
          <p class="pequeno">Tus marcaciones sin enviar siguen guardadas en este teléfono y no se pierden.</p>
          @if (actualizacion.sinNovedad()) {
            <p class="error-texto" role="alert">
              Todavía no se pudo descargar la versión nueva. Conéctate a internet e inténtalo de nuevo en un momento.
            </p>
          }
          <button class="btn btn-primario grande" [disabled]="actualizacion.actualizando()" (click)="actualizacion.actualizar()">
            {{ actualizacion.actualizando() ? 'Actualizando…' : 'Actualizar ahora' }}
          </button>
        </div>
      </div>
    }

    <!-- Avisos flotantes (esquina inferior derecha) -->
    <div class="avisos" aria-live="polite">
      @for (aviso of avisos.lista(); track aviso.id) {
        <div class="vidrio aviso" [class.aviso-error]="aviso.tipo === 'error'" role="status">{{ aviso.texto }}</div>
      }
    </div>
  `,
  styles: `
    .avisos { position: fixed; right: 16px; bottom: 16px; z-index: 100; display: flex; flex-direction: column; gap: 8px; }
    .aviso { max-width: 360px; padding: 10px 16px; border-radius: 16px; font-weight: 600; color: var(--ok); }
    .aviso-error { color: var(--error); }
    .barra-version { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 110; display: flex; align-items: center;
                     gap: 14px; padding: 8px 8px 8px 20px; border-radius: 999px; font-weight: 600; width: max-content; max-width: calc(100vw - 24px); }
    .bloqueo { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px;
               background: rgba(20, 16, 18, 0.55); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
    .bloqueo-caja { width: 100%; max-width: 400px; display: grid; gap: 12px; padding: 28px; border-radius: 30px; text-align: center; }
    .bloqueo-caja h1 { font-size: 1.8rem; letter-spacing: -0.04em; }
    .bloqueo-caja p { margin: 0; color: var(--suave); }
    .bloqueo-caja .pequeno { font-size: 13px; }
    .grande { padding: 14px; font-size: 16px; margin-top: 4px; }
  `,
})
export class App {
  protected readonly avisos = inject(Avisos);
  protected readonly actualizacion = inject(Actualizacion);
  protected readonly extras = componentesDemo;
  private readonly instalacion = inject(Instalacion); // se crea al arrancar: el evento de instalación puede llegar muy pronto
}
