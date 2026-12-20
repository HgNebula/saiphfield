import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, mensajeDe } from '../../../core/api';
import { Avisos } from '../../../core/avisos';
import { DomicilioDto } from '../../../core/modelos';

/** Domicilios de clientes: lista y alta de un domicilio nuevo. */
@Component({
  selector: 'app-domicilios',
  imports: [FormsModule],
  template: `
    <header class="cabecera">
      <div>
        <h1>Domicilios</h1>
        <p class="sub">Los domicilios de clientes que visitan los técnicos.</p>
      </div>
      <button class="btn btn-primario" (click)="abrir()">+ Nuevo domicilio</button>
    </header>

    <section class="tarjeta">
      <div class="tabla-envoltorio">
        <table class="tabla">
          <thead>
            <tr><th>Código</th><th>Nombre</th><th>Ciudad</th><th>Dirección</th><th>Coordenadas</th></tr>
          </thead>
          <tbody>
            @for (l of domicilios(); track l.id) {
              <tr>
                <td class="codigo">{{ l.codigo }}</td>
                <td><b>{{ l.nombre }}</b></td>
                <td>{{ l.ciudad }}</td>
                <td>{{ l.direccion || '—' }}</td>
                <td class="codigo">{{ l.latitud.toFixed(5) }}, {{ l.longitud.toFixed(5) }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="vacio">{{ cargando() ? 'Cargando…' : 'Todavía no hay domicilios.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (abierto()) {
      <div class="fondo-modal" (mousedown)="abierto.set(false)">
        <div class="modal vidrio-denso" role="dialog" aria-modal="true" aria-label="Nuevo domicilio" (mousedown)="$event.stopPropagation()">
          <h2>Nuevo domicilio</h2>
          <form class="formulario" (ngSubmit)="guardar()">
            <div class="fila-2">
              <label class="campo"><span>Código</span><input class="input" name="codigo" required maxlength="30" [(ngModel)]="codigo" /></label>
              <label class="campo"><span>Ciudad</span><input class="input" name="ciudad" required maxlength="80" [(ngModel)]="ciudad" /></label>
            </div>
            <label class="campo"><span>Nombre</span><input class="input" name="nombre" required maxlength="150" [(ngModel)]="nombre" /></label>
            <label class="campo"><span>Dirección</span><input class="input" name="direccion" maxlength="250" [(ngModel)]="direccion" /></label>
            <div class="fila-2">
              <label class="campo"><span>Latitud</span><input class="input" name="lat" inputmode="decimal" placeholder="-2.17" required [(ngModel)]="latitud" /></label>
              <label class="campo"><span>Longitud</span><input class="input" name="lng" inputmode="decimal" placeholder="-79.90" required [(ngModel)]="longitud" /></label>
            </div>
            <p class="ayuda">Tip: en Google Maps, clic derecho sobre el domicilio y toca las coordenadas para copiarlas. Usa punto decimal.</p>
            @if (error()) { <p class="error-texto" role="alert">{{ error() }}</p> }
            <div class="acciones">
              <button type="button" class="btn" (click)="abierto.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-primario" [disabled]="guardando()">Guardar</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .cabecera { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .sub { margin: 2px 0 0; color: var(--suave); }
    .codigo { font-family: ui-monospace, 'Cascadia Mono', monospace; font-size: 12px; color: var(--suave); }
    .ayuda { margin: 0; font-size: 12px; color: var(--suave); }
  `,
})
export class Domicilios implements OnInit {
  private readonly api = inject(Api);
  private readonly avisos = inject(Avisos);

  protected readonly domicilios = signal<DomicilioDto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly abierto = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly codigo = signal('');
  protected readonly nombre = signal('');
  protected readonly ciudad = signal('GUAYAQUIL');
  protected readonly direccion = signal('');
  protected readonly latitud = signal('');
  protected readonly longitud = signal('');

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      this.domicilios.set(await this.api.domicilios());
    } catch (e) {
      this.avisos.error(mensajeDe(e));
    } finally {
      this.cargando.set(false);
    }
  }

  protected abrir(): void {
    this.error.set(null);
    this.abierto.set(true);
  }

  protected async guardar(): Promise<void> {
    // Los campos numéricos llegan como texto: se convierten aquí (la API vuelve a validar los rangos).
    const latitud = Number(this.latitud().replace(',', '.'));
    const longitud = Number(this.longitud().replace(',', '.'));
    if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) {
      this.error.set('Las coordenadas deben ser números (usa punto decimal)');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    try {
      const domicilio = await this.api.crearDomicilio({
        codigo: this.codigo(), nombre: this.nombre(), ciudad: this.ciudad(), direccion: this.direccion(), latitud, longitud,
      });
      this.avisos.ok(`Domicilio ${domicilio.codigo} creado`);
      this.abierto.set(false);
      this.codigo.set(''); this.nombre.set(''); this.direccion.set(''); this.latitud.set(''); this.longitud.set('');
      await this.cargar();
    } catch (e) {
      this.error.set(mensajeDe(e));
    } finally {
      this.guardando.set(false);
    }
  }
}
