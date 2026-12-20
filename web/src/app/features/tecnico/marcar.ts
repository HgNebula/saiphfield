import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Avisos } from '../../core/avisos';
import { Cola } from '../../core/local/cola';
import { Jornada } from '../../core/local/jornada';
import { MARGEN_METROS, distanciaMetros, textoDistancia } from '../../shared/geo';
import { comprimirFoto } from '../../shared/imagen';
import { Gps } from './gps';
import { DEMO, fotoDeEjemplo } from '../../../entorno';

/**
 * Marcar entrada o salida: GPS + foto de cámara. No se calcula nada «oficial» aquí: se guarda la marcación en el
 * teléfono (IndexedDB) y la cola la envía; el servidor mide la distancia, decide si es válida y deja la visita en su estado.
 * La distancia que se muestra es solo una guía para que la persona sepa si conviene acercarse o justificar.
 */
@Component({
  selector: 'app-marcar',
  imports: [FormsModule],
  template: `
    <main class="tec marcar">
      <div class="marcar-top">
        <button class="liquido boton-redondo" (click)="volver()" aria-label="Volver">
          <svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7" /></svg>
        </button>
        <div>
          <span class="etiqueta">{{ visita()?.accion === 'SALIDA' ? 'Salida' : 'Entrada' }}</span>
          <h1>{{ visita()?.plan?.nombre ?? 'Visita' }}</h1>
        </div>
      </div>

      @if (!visita()) {
        <p class="vacio">No se encontró esta visita en tu plan de hoy.</p>
      } @else if (!visita()!.accion) {
        <p class="nota buena">Esta visita ya no necesita marcaciones.</p>
      } @else {
        <!-- Estado del GPS -->
        <section class="liquido estado-gps" [class.cerca]="estimada() !== null && estimada()! <= margen" [class.lejos]="estimada() !== null && estimada()! > margen">
          @if (gps.estado() === 'denegado') {
            <span class="grande">GPS</span>
            <b>Permiso de ubicación denegado</b>
            <p>Actívalo en los ajustes del navegador y vuelve a intentar.</p>
          } @else if (!gps.posicion()) {
            <span class="grande">…</span>
            <b>Buscando señal GPS</b>
            <p>Sal a un lugar abierto si tarda.</p>
          } @else {
            <span class="grande">{{ textoDistancia(estimada()!) }}</span>
            <b>{{ estimada()! <= margen ? 'Estás en el punto' : 'Estás lejos del punto' }}</b>
            <p>Precisión del GPS: ±{{ precision() }} m · el servidor confirma la distancia</p>
          }
        </section>

        @if (demo) {
          <!-- Solo en la demo pública: no hay GPS real, se elige dónde «está» la persona -->
          <div class="liquido demo-simular">
            <span>Demo · ubicación simulada</span>
            <button class="btn-ghost" (click)="ponerEn(0)">En el domicilio</button>
            <button class="btn-ghost" (click)="ponerEn(450)">A 450 m</button>
          </div>
        }

        <!-- Cámara: en el celular abre la cámara trasera directamente -->
        <input #archivo type="file" accept="image/*" capture="environment" hidden (change)="alElegirFoto($event)" />
        <button class="disparador" [class.con-foto]="!!vistaPrevia()" (click)="archivo.click()" [disabled]="procesando()">
          @if (vistaPrevia(); as url) {
            <img [src]="url" alt="Foto tomada" />
          } @else {
            <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            {{ procesando() ? 'Procesando foto…' : 'Tomar foto del punto' }}
          }
        </button>
        @if (vistaPrevia()) {
          <button class="btn-ghost" style="justify-self:center" (click)="archivo.click()">Repetir foto</button>
        } @else if (demo) {
          <button class="btn-ghost" style="justify-self:center" (click)="usarFotoDeEjemplo()" [disabled]="procesando()">Usar foto de ejemplo</button>
        }

        @if (estimada() !== null && estimada()! > margen) {
          <label class="campo">
            <span>Justificación (estás fuera de los {{ margen }} m)</span>
            <textarea class="input" [(ngModel)]="justificacion" placeholder="¿Por qué marcas desde aquí?"></textarea>
          </label>
          <p class="nota">La marcación quedará «por revisar» hasta que un coordinador la apruebe.</p>
        }

        <button class="btn btn-primario confirmar" [disabled]="!puedeConfirmar()" (click)="confirmar()">
          {{ guardando() ? 'Guardando…' : 'Confirmar ' + (visita()!.accion === 'SALIDA' ? 'salida' : 'entrada') }}
        </button>
        <p class="fecha-larga" style="text-align:center; font-size:12px; text-transform:none">
          Se guarda primero en tu teléfono y se envía apenas haya conexión.
        </p>
      }
    </main>
  `,
})
export class Marcar implements OnDestroy {
  protected readonly gps = inject(Gps);
  private readonly jornada = inject(Jornada);
  private readonly cola = inject(Cola);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);
  private readonly planId = Number(inject(ActivatedRoute).snapshot.paramMap.get('planId'));
  private readonly liberarGps = this.gps.usar();

  protected readonly margen = MARGEN_METROS;
  protected readonly textoDistancia = textoDistancia;
  protected readonly visita = computed(() => this.jornada.visita(this.planId));
  protected readonly foto = signal<Blob | null>(null);
  protected readonly vistaPrevia = signal<string | null>(null);
  protected readonly procesando = signal(false);
  protected readonly guardando = signal(false);
  protected justificacion = '';
  protected readonly demo = DEMO;

  constructor() {
    // Demo: al abrir la visita se simula estar en el domicilio (si no hay posición o la que hay es de otro lado)
    if (DEMO) effect(() => {
      const v = this.visita(), p = this.gps.posicion();
      if (v && (!p || distanciaMetros(p, { lat: v.plan.latitud, lng: v.plan.longitud }) > 2000)) this.ponerEn(0);
    });
  }

  protected readonly estimada = computed(() => {
    const p = this.gps.posicion();
    const v = this.visita();
    return p && v ? distanciaMetros(p, { lat: v.plan.latitud, lng: v.plan.longitud }) : null;
  });
  protected readonly precision = computed(() => Math.round(this.gps.posicion()?.precision ?? 0));
  protected readonly puedeConfirmar = computed(
    () => !!this.gps.posicion() && !!this.foto() && !this.procesando() && !this.guardando() && !!this.visita()?.accion,
  );

  ngOnDestroy(): void {
    this.liberarGps();
    this.soltarVistaPrevia();
  }

  protected async alElegirFoto(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    this.procesando.set(true);
    try {
      const reducida = await comprimirFoto(archivo);
      this.soltarVistaPrevia();
      this.foto.set(reducida);
      this.vistaPrevia.set(URL.createObjectURL(reducida));
    } catch {
      this.avisos.error('No se pudo leer la foto. Intenta de nuevo.');
    } finally {
      this.procesando.set(false);
    }
  }

  protected async confirmar(): Promise<void> {
    const v = this.visita();
    const pos = this.gps.posicion();
    const foto = this.foto();
    if (!v?.accion || !pos || !foto) return;
    this.guardando.set(true);
    try {
      const fuera = (this.estimada() ?? 0) > MARGEN_METROS;
      await this.cola.encolar({
        planId: v.plan.planId,
        domicilioId: v.plan.domicilioId,
        domicilioNombre: v.plan.nombre,
        tipo: v.accion,
        latitud: pos.lat,
        longitud: pos.lng,
        precisionMetros: Math.round(pos.precision),
        justificacion: fuera ? this.justificacion.trim() || null : null,
        foto,
      });
      // Aquí YA está a salvo en IndexedDB, aunque el envío tarde o falle.
      this.avisos.ok(navigator.onLine ? 'Guardada. Enviando…' : 'Guardada en tu teléfono. Se enviará al volver la conexión.');
      await this.router.navigate(['/app/hoy']);
    } catch {
      this.avisos.error('No se pudo guardar la marcación en el teléfono. Revisa el espacio disponible.');
    } finally {
      this.guardando.set(false);
    }
  }

  /** Demo: pone la «ubicación» a tantos metros al norte del domicilio (con 0 queda a unos 15 m, dentro del margen). */
  protected ponerEn(metros: number): void {
    const v = this.visita();
    if (v) this.gps.inyectar(v.plan.latitud + (metros || 15) / 111_320, v.plan.longitud);
  }

  /** Demo: foto de una fachada dibujada, para probar sin cámara. */
  protected async usarFotoDeEjemplo(): Promise<void> {
    if (!fotoDeEjemplo) return;
    this.procesando.set(true);
    try {
      const foto = await fotoDeEjemplo(this.visita()?.plan.nombre ?? 'Domicilio');
      this.soltarVistaPrevia();
      this.foto.set(foto);
      this.vistaPrevia.set(URL.createObjectURL(foto));
    } finally {
      this.procesando.set(false);
    }
  }

  protected volver(): void {
    history.length > 1 ? history.back() : void this.router.navigate(['/app/hoy']);
  }

  private soltarVistaPrevia(): void {
    const url = this.vistaPrevia();
    if (url) URL.revokeObjectURL(url);
  }
}
