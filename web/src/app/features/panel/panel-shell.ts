import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Sesion } from '../../core/sesion';

/** El «marco» del panel: menú lateral flotante de vidrio + el área donde se muestra cada pantalla. */
@Component({
  selector: 'app-panel-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="marco">
      <aside class="vidrio menu">
        <div class="marca">SaiphField</div>

        <nav aria-label="Principal">
          <a routerLink="asignacion" routerLinkActive="activo" class="enlace">Asignación de rutas</a>
          <a routerLink="domicilios" routerLinkActive="activo" class="enlace">Domicilios</a>
          <a routerLink="revision" routerLinkActive="activo" class="enlace">Revisión de marcaciones</a>
        </nav>

        <div class="usuario">
          <p class="nombre">{{ sesion.usuario()?.nombre }}</p>
          <p class="rol">{{ sesion.usuario()?.rol }}</p>
          <button class="btn" (click)="sesion.salir()">Cerrar sesión</button>
        </div>
      </aside>

      <main class="contenido"><router-outlet /></main>
    </div>
  `,
  styles: `
    .marco { display: flex; min-height: 100dvh; gap: 16px; padding: 12px; }
    .menu { position: sticky; top: 12px; align-self: flex-start; height: calc(100dvh - 24px); width: 248px; flex: none;
            display: flex; flex-direction: column; padding: 14px; border-radius: 28px; }
    .marca { padding: 6px 10px 18px; font-size: 1.15rem; font-weight: 800; letter-spacing: -0.03em; }
    nav { display: flex; flex-direction: column; gap: 4px; flex: 1; }
    .enlace { padding: 9px 14px; border: 1px solid transparent; border-radius: 999px; font-weight: 600; text-decoration: none; color: var(--suave); transition: background 0.15s; }
    .enlace:hover { background: rgba(20, 16, 18, 0.06); color: var(--texto); }
    /* El elemento activo se «eleva»: blanco sólido con borde de luz y sombra */
    .enlace.activo { color: var(--texto); font-weight: 700; background: #fff; border-color: var(--vidrio-borde);
                     box-shadow: 0 0 0 1px var(--vidrio-aro), 0 8px 20px -10px rgba(20, 16, 18, 0.3); }
    .usuario { padding: 12px; border-radius: 18px; background: rgba(20, 16, 18, 0.05); display: grid; gap: 2px; }
    .nombre { margin: 0; font-weight: 700; }
    .rol { margin: 0 0 8px; font-size: 11px; color: var(--suave); letter-spacing: 0.05em; }
    .contenido { flex: 1; min-width: 0; padding: 8px 8px 24px; }
    @media (max-width: 860px) {
      .marco { flex-direction: column; }
      .menu { position: static; width: auto; height: auto; flex-direction: row; align-items: center; flex-wrap: wrap; gap: 8px; }
      .marca { padding: 0 10px 0 0; }
      nav { flex-direction: row; flex-wrap: wrap; }
      .usuario { display: none; }
    }
  `,
})
export class PanelShell {
  protected readonly sesion = inject(Sesion);
}
