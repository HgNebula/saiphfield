import { Component, computed, inject } from '@angular/core';
import { Avisos } from '../../core/avisos';
import { Cola } from '../../core/local/cola';
import { Almacenamiento } from '../../core/local/almacenamiento';
import { MarcacionEnCola } from '../../core/local/db';
import { Sesion } from '../../core/sesion';
import { fechaHoraEcuador } from '../../shared/fechas';
import { textoDistancia } from '../../shared/geo';

const HORAS_ALERTA = 2;

/**
 * «Envíos»: lo que sale del teléfono. Es la pantalla que vuelve VISIBLE el riesgo del modo sin conexión: cuántas
 * marcaciones esperan, desde hace cuánto, si el navegador prometió no borrarlas, y qué hacer con las rechazadas.
 */
@Component({
  selector: 'app-envios',
  template: `
    <main class="tec">
      <header class="cabecera">
        <div>
          <p class="saludo">Envíos</p>
          <div class="cifra-grande">{{ cola.sinEnviar().length }}</div>
          <p class="fecha-larga" style="text-transform:none">{{ cola.sinEnviar().length === 1 ? 'marcación por enviar' : 'marcaciones por enviar' }}</p>
        </div>
        <button class="btn btn-oscuro" (click)="cola.sincronizar()" [disabled]="cola.enviando() || cola.sinEnviar().length === 0">
          {{ cola.enviando() ? 'Enviando…' : 'Enviar ahora' }}
        </button>
      </header>

      <div class="resumen-envios">
        @if (horasEsperando() >= horasAlerta) {
          <p class="nota mala" role="alert">
            Hay marcaciones sin enviar desde hace {{ horasEsperando() }} h. Conéctate a internet; mientras tanto siguen guardadas en este teléfono.
          </p>
        }
        @if (almacen.persistente() === false) {
          <p class="nota" role="alert">
            El navegador puede borrar los datos de esta app si le falta espacio. Instálala (menú ⋮ → «Instalar aplicación») y guarda una copia si tienes marcaciones sin enviar.
          </p>
        } @else if (almacen.persistente() === true && cola.sinEnviar().length > 0) {
          <p class="nota buena">Almacenamiento protegido: el navegador no borrará estas marcaciones por su cuenta.</p>
        }
        @if (cola.sinEnviar().length + cola.conError().length > 0) {
          <div>
            <button class="btn-ghost" (click)="exportar()">Guardar copia de seguridad (.json)</button>
          </div>
        }
      </div>

      @if (cola.items().length === 0) {
        <div class="vacio-grande">
          <b>Todo al día</b>
          <span>Las marcaciones que hagas aparecerán aquí hasta que se confirmen en el servidor.</span>
        </div>
      } @else {
        @for (m of ordenadas(); track m.clienteId) {
          <article class="envio" [class]="'envio est-' + m.estado">
            <div class="fila" style="justify-content:space-between">
              <h3>{{ m.tipo === 'ENTRADA' ? 'Entrada' : 'Salida' }} · {{ m.domicilioNombre }}</h3>
              <span class="pildora" [class]="'pildora est-' + m.estado">{{ etiquetaEnvio(m) }}</span>
            </div>
            <div class="fila">
              <span>{{ hora(m.capturadoEn) }}</span>
              @if (m.resultado; as r) {
                <span>· a {{ distancia(r.distanciaMetros) }}</span>
                <span [style.color]="r.validada && !r.relojSospechoso ? 'var(--ok)' : 'var(--aviso)'">
                  · {{ r.validada ? (r.relojSospechoso ? 'hora en revisión' : 'válida') : 'fuera de rango, en revisión' }}
                </span>
              }
              @if (m.intentos > 0 && m.estado !== 'ENVIADA') { <span>· {{ m.intentos }} intento{{ m.intentos > 1 ? 's' : '' }}</span> }
            </div>
            @if (m.ultimoError) {
              <p class="error-texto">{{ m.ultimoError }}</p>
            }
            @if (m.estado === 'ERROR') {
              <div class="acciones-fila" style="display:flex; gap:8px">
                <button class="btn-ghost" (click)="cola.reintentar(m.clienteId)">Reintentar</button>
                <button class="btn-ghost" style="color: var(--error)" (click)="descartar(m)">Descartar</button>
              </div>
            }
          </article>
        }
      }

      <section class="resumen-envios" style="margin-top: 36px">
        <span class="etiqueta">Cuenta</span>
        <div class="fila" style="display:flex; align-items:center; justify-content:space-between; gap:12px">
          <b>{{ sesion.usuario()?.nombre }}</b>
          <button class="btn" (click)="salir()">Cerrar sesión</button>
        </div>
        @if (almacen.usadoMb() !== null) {
          <p class="fecha-larga" style="text-transform:none; font-size:12px; margin:0">
            Espacio usado: {{ almacen.usadoMb() }} MB de {{ almacen.cuotaMb() }} MB
          </p>
        }
      </section>
    </main>
  `,
})
export class Envios {
  protected readonly cola = inject(Cola);
  protected readonly almacen = inject(Almacenamiento);
  protected readonly sesion = inject(Sesion);
  private readonly avisos = inject(Avisos);

  protected readonly horasAlerta = HORAS_ALERTA;
  protected readonly horasEsperando = computed(() => Math.floor(this.cola.antiguaMs() / 3_600_000));
  protected readonly hora = fechaHoraEcuador;
  protected readonly distancia = textoDistancia;

  /** Primero lo que necesita atención (error, pendiente) y al final lo ya enviado. */
  protected readonly ordenadas = computed(() => {
    const peso = (m: MarcacionEnCola) => (m.estado === 'ERROR' ? 0 : m.estado === 'ENVIADA' ? 2 : 1);
    return [...this.cola.items()].sort((a, b) => peso(a) - peso(b) || b.capturadoEn.localeCompare(a.capturadoEn));
  });

  protected etiquetaEnvio(m: MarcacionEnCola): string {
    return { PENDIENTE_ENVIO: 'POR ENVIAR', ENVIANDO: 'ENVIANDO', ENVIADA: 'ENVIADA', ERROR: 'RECHAZADA' }[m.estado];
  }

  protected async descartar(m: MarcacionEnCola): Promise<void> {
    if (confirm('¿Descartar esta marcación? Se borrará la foto y las coordenadas de este teléfono.')) await this.cola.descartar(m.clienteId);
  }

  protected async exportar(): Promise<void> {
    const archivo = await this.cola.exportar();
    const url = URL.createObjectURL(archivo);
    const a = document.createElement('a');
    a.href = url;
    a.download = `marcaciones-pendientes-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    this.avisos.ok('Copia guardada');
  }

  protected salir(): void {
    const n = this.cola.sinEnviar().length;
    const aviso = n > 0 ? `Tienes ${n} marcación(es) sin enviar. Seguirán guardadas en este teléfono y se enviarán cuando vuelvas a entrar. ¿Cerrar sesión?` : '¿Cerrar sesión?';
    if (confirm(aviso)) this.sesion.salir();
  }
}
