import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Almacenamiento } from '../../core/local/almacenamiento';
import { Cola } from '../../core/local/cola';
import { PlanDelDia } from '../../core/local/plan-local';

/**
 * El marco de la app del técnico: pantalla + barra de navegación de vidrio flotante + chip de estado.
 * También es quien «enciende» lo offline-first al abrir la zona: base local, cola de envío y almacenamiento persistente.
 */
@Component({
  selector: 'app-tec-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <!-- Chip de estado: solo aparece cuando hay algo que decir (sin conexión o marcaciones sin enviar) -->
    @if (mensajeChip(); as m) {
      <a class="liquido chip-estado" routerLink="/app/envios" aria-live="polite">
        <i [style.background]="m.color"></i>{{ m.texto }}
      </a>
    }

    <router-outlet />

    @if (!enMarcar()) {
    <nav class="liquido nav-flotante" aria-label="Navegación principal">
      <span class="gota" aria-hidden="true"></span>
      <a routerLink="/app/hoy" routerLinkActive="activa">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        Hoy
      </a>
      <a routerLink="/app/mapa" routerLinkActive="activa">
        <svg viewBox="0 0 24 24"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
        Mapa
      </a>
      <a routerLink="/app/envios" routerLinkActive="activa">
        <svg viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z" /></svg>
        Envíos
        @if (cola.sinEnviar().length + cola.conError().length > 0) {
          <span class="contador">{{ cola.sinEnviar().length + cola.conError().length }}</span>
        }
      </a>
    </nav>
    }
  `,
})
export class TecShell implements OnInit, OnDestroy {
  protected readonly cola = inject(Cola);
  private readonly plan = inject(PlanDelDia);
  private readonly almacenamiento = inject(Almacenamiento);
  private readonly router = inject(Router);
  private enLinea = () => void this.plan.refrescar();
  /** En la pantalla de marcar la barra se oculta: es una tarea de una sola cosa, sin distracciones. */
  protected readonly enMarcar = signal(this.router.url.includes('/marcar/'));
  private readonly enEnvios = signal(this.router.url.includes('/envios'));
  private readonly suscripcion = this.router.events.subscribe((e) => {
    if (e instanceof NavigationEnd) {
      this.enMarcar.set(e.urlAfterRedirects.includes('/marcar/'));
      this.enEnvios.set(e.urlAfterRedirects.includes('/envios'));
    }
  });

  protected readonly mensajeChip = computed(() => {
    const n = this.cola.sinEnviar().length;
    const err = this.cola.conError().length;
    if (this.enEnvios()) return null; // en «Envíos» el chip sobra: la pantalla ya lo cuenta todo
    if (err > 0) return { texto: `${err} marcación${err > 1 ? 'es' : ''} con error`, color: 'var(--error)' };
    if (this.plan.sinConexion()) {
      return { texto: n > 0 ? `Sin conexión · ${n} por enviar` : 'Sin conexión · datos guardados', color: 'var(--aviso)' };
    }
    if (n > 0) return { texto: `${n} por enviar`, color: 'var(--aviso)' };
    return null;
  });

  async ngOnInit(): Promise<void> {
    void this.almacenamiento.iniciar();
    await this.plan.cargarLocal(); // lo guardado se ve al instante, haya o no red
    await this.cola.iniciar();
    void this.plan.refrescar();
    addEventListener('online', this.enLinea);
  }

  ngOnDestroy(): void {
    removeEventListener('online', this.enLinea);
    this.suscripcion.unsubscribe();
    this.cola.detener();
  }
}
