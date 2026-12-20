import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Jornada, Visita } from '../../core/local/jornada';
import { Instalacion } from '../../core/instalacion';
import { PlanDelDia } from '../../core/local/plan-local';
import { Sesion } from '../../core/sesion';
import { etiquetaEstado, hoyIso } from '../../shared/fechas';

const CIRCUNFERENCIA = 2 * Math.PI * 32;

/** «Plan de hoy»: la línea de tiempo de las visitas del día. Lee de IndexedDB, así que abre al instante y sin señal. */
@Component({
  selector: 'app-hoy',
  template: `
    <main class="tec">
      <header class="cabecera">
        <div>
          <p class="saludo">{{ saludo() }}, {{ primerNombre() }}</p>
          <h1 class="titulo-gigante">Hoy</h1>
          <p class="fecha-larga">{{ fechaLarga }}</p>
        </div>
        <div class="anillo" [attr.aria-label]="jornada.hechas() + ' de ' + jornada.total() + ' visitas completas'">
          <svg viewBox="0 0 76 76">
            <circle class="pista" cx="38" cy="38" r="32" />
            <circle class="avance" cx="38" cy="38" r="32" [attr.stroke-dasharray]="circunferencia" [attr.stroke-dashoffset]="desfase()" />
          </svg>
          <b>{{ jornada.hechas() }}/{{ jornada.total() }}</b>
        </div>
      </header>

      @if (plan.relojDesfasado()) {
        <p class="nota mala" role="alert">
          La hora de tu teléfono difiere de la del servidor. Las marcaciones quedarían en revisión: corrige la fecha y hora en Ajustes.
        </p>
      }

      @if (inst.deberiaOfrecer()) {
        <section class="liquido banner-instalar">
          <div>
            <b>Instala la app</b>
            <small>Se abre más rápido y se actualiza sola.</small>
          </div>
          <button class="btn btn-oscuro btn-chico" (click)="instalar()">Instalar</button>
          <button class="btn-ghost" (click)="inst.ocultarBanner()" aria-label="Ocultar">✕</button>
        </section>
      }

      @if (jornada.siguiente(); as s) {
        <section class="liquido siguiente" aria-label="Siguiente parada">
          <span class="etiqueta">Siguiente parada</span>
          <h2>{{ s.plan.nombre }}</h2>
          <p>{{ s.plan.direccion }}</p>
          <div class="botones">
            <button class="btn btn-oscuro" (click)="ir(s)">Ir ahora</button>
            <button class="btn btn-primario" (click)="marcar(s)">Marcar {{ s.accion === 'SALIDA' ? 'salida' : 'entrada' }}</button>
          </div>
        </section>
      }

      @if (!plan.cargado()) {
        <p class="vacio">Cargando…</p>
      } @else if (jornada.total() === 0) {
        <div class="vacio-grande">
          <b>Sin visitas para hoy</b>
          <span>
            {{ plan.sinConexion() ? 'No hay conexión y no hay un plan guardado en este teléfono.' : 'Tu coordinador aún no te asignó puntos.' }}
          </span>
          <button class="btn" (click)="plan.refrescar()" [disabled]="plan.actualizando()">Actualizar</button>
        </div>
      } @else {
        <ol class="linea">
          @for (v of jornada.visitas(); track v.plan.planId; let i = $index) {
            <li class="parada" [class]="'parada est-' + v.estado" [class.hecha]="v.estado === 'REALIZADA'" [class.activa]="v === jornada.siguiente()">
              <span class="nodo">{{ v.estado === 'REALIZADA' ? '✓' : i + 1 }}</span>
              <div class="cuerpo">
                <h3>{{ v.plan.nombre }}</h3>
                <p class="dir">{{ v.plan.codigo }} · {{ v.plan.direccion }}</p>
                <div class="meta">
                  <span class="pildora" [class]="'pildora est-' + v.estado">{{ etiqueta(v.estado) }}</span>
                  @if (v.sinEnviar > 0) {
                    <span class="insignia-envio">Sin enviar</span>
                  }
                  @if (v.conError) {
                    <span class="insignia-envio" style="color: var(--error)">Con error</span>
                  }
                </div>
                @if (v.accion) {
                  <div class="acciones-fila">
                    <button class="btn-ghost" (click)="ir(v)">Ver en mapa</button>
                    <button class="btn-ghost principal" (click)="marcar(v)">Marcar {{ v.accion === 'SALIDA' ? 'salida' : 'entrada' }}</button>
                  </div>
                } @else {
                  <div class="acciones-fila">
                    <button class="btn-ghost" (click)="verEnMapa(v)">Ver en mapa</button>
                  </div>
                }
              </div>
            </li>
          }
        </ol>

        <p class="fecha-larga" style="text-align:center; font-size:12px; text-transform:none; margin-top:8px">
          {{ plan.sinConexion() ? 'Sin conexión · ' : '' }}Actualizado {{ ultima() }}
          <button class="btn-ghost" style="margin-left:8px" (click)="plan.refrescar()" [disabled]="plan.actualizando()">
            {{ plan.actualizando() ? 'Actualizando…' : 'Actualizar' }}
          </button>
        </p>
      }
    </main>
  `,
})
export class Hoy {
  protected readonly jornada = inject(Jornada);
  protected readonly plan = inject(PlanDelDia);
  protected readonly inst = inject(Instalacion);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);

  protected readonly circunferencia = CIRCUNFERENCIA;
  protected readonly etiqueta = etiquetaEstado;
  protected readonly fechaLarga = ((t: string) => t.charAt(0).toUpperCase() + t.slice(1))(
    new Date(`${hoyIso()}T12:00:00`).toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' }),
  );

  protected readonly primerNombre = computed(() => (this.sesion.usuario()?.nombre ?? '').split(' ')[0]);
  protected readonly desfase = computed(() => {
    const total = this.jornada.total();
    return CIRCUNFERENCIA * (1 - (total ? this.jornada.hechas() / total : 0));
  });

  protected saludo(): string {
    const h = Number(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Guayaquil' }).slice(0, 2));
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  protected ultima(): string {
    const t = this.plan.ultimaSync();
    return t ? new Date(t).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Guayaquil' }) : 'nunca';
  }

  /** Abre el mapa con la parada elegida y arranca el seguimiento. */
  protected ir(v: Visita): void {
    void this.router.navigate(['/app/mapa'], { queryParams: { plan: v.plan.planId, ir: 1 } });
  }

  protected verEnMapa(v: Visita): void {
    void this.router.navigate(['/app/mapa'], { queryParams: { plan: v.plan.planId } });
  }

  /** Android: diálogo de instalación del navegador. iPhone (sin diálogo posible): la página con los pasos manuales. */
  protected async instalar(): Promise<void> {
    if (this.inst.puedeInstalar()) await this.inst.instalar();
    else void this.router.navigate(['/instalar']);
  }

  protected marcar(v: Visita): void {
    void this.router.navigate(['/app/marcar', v.plan.planId]);
  }
}
