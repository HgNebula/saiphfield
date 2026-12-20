import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Api, mensajeDe } from '../../../core/api';
import { Avisos } from '../../../core/avisos';
import { MarcacionAdminDto, PaginaDto } from '../../../core/modelos';
import { etiquetaEstado, fechaHoraEcuador } from '../../../shared/fechas';

/**
 * Bandeja del coordinador: marcaciones hechas a más de 200 m del domicilio. Con la foto, la distancia y la justificación del
 * tecnico, el coordinador decide: Aprobar (OK, la visita cuenta) o Rechazar (SOSPECHOSA, la visita no cuenta).
 */
@Component({
  selector: 'app-revision',
  template: `
    <header class="cabecera">
      <div>
        <h1>Revisión de marcaciones</h1>
        <p class="sub">Marcaciones fuera del margen de 200 m, o con la hora del teléfono sospechosa, que esperan una decisión.</p>
      </div>
      <button class="btn" (click)="cargar(1)" [disabled]="cargando()">Actualizar</button>
    </header>

    @if (cargando() && !datos()) {
      <p class="vacio">Cargando…</p>
    } @else if (!datos()?.items?.length) {
      <div class="tarjeta vacio">No hay marcaciones por revisar. 🎉</div>
    }

    <div class="rejilla">
      @for (m of datos()?.items; track m.id) {
        <article class="tarjeta marcacion">
          <div class="foto">
            @if (fotos()[m.id]; as url) {
              @if (fotosRotas().has(m.id)) {
                <span>No se pudo mostrar la foto</span>
              } @else {
                <img [src]="url" alt="Foto de la marcación" (error)="marcarFotoRota(m.id)" />
              }
            } @else {
              <span>{{ m.tieneFoto ? 'Cargando foto…' : 'Sin foto' }}</span>
            }
          </div>

          <div class="cuerpo">
            <div class="fila">
              <b>{{ m.tecnicoNombre }}</b>
              <span class="pildora est-POR_REVISAR">{{ m.tipo }}</span>
            </div>
            <p class="domicilio">{{ m.domicilioNombre }}</p>
            <p class="fecha">
              @if (m.capturadoEn) { Tomada {{ fechaHora(m.capturadoEn) }} · recibida {{ fechaHora(m.creadoEn) }} } @else { {{ fechaHora(m.creadoEn) }} }
            </p>
            @if (m.relojSospechoso) {
              <p class="reloj"><span class="pildora est-NO_REALIZADA">HORA SOSPECHOSA</span> La hora del teléfono no coincide con la del servidor.</p>
            }
            @if (m.validada) {
              <p class="dentro">Dentro del margen ({{ m.distanciaMetros.toFixed(0) }} m del domicilio)</p>
            } @else {
              <p class="distancia">A <b>{{ m.distanciaMetros.toFixed(0) }} m</b> del domicilio (máximo 200 m)</p>
            }
            <blockquote>{{ m.justificacion || 'Sin justificación' }}</blockquote>

            <div class="acciones">
              <button class="btn btn-peligro" [disabled]="decidiendo() === m.id" (click)="decidir(m, 'SOSPECHOSA')">Rechazar</button>
              <button class="btn btn-primario" [disabled]="decidiendo() === m.id" (click)="decidir(m, 'OK')">Aprobar</button>
            </div>
          </div>
        </article>
      }
    </div>

    @if (datos(); as d) {
      @if (d.totalPaginas > 1) {
        <footer class="pie">
          <button class="btn btn-chico" [disabled]="d.pagina <= 1" (click)="cargar(d.pagina - 1)">Anterior</button>
          <span>Página {{ d.pagina }} de {{ d.totalPaginas }} · {{ d.totalRegistros }} por revisar</span>
          <button class="btn btn-chico" [disabled]="d.pagina >= d.totalPaginas" (click)="cargar(d.pagina + 1)">Siguiente</button>
        </footer>
      }
    }
  `,
  styles: `
    .cabecera { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .sub { margin: 2px 0 0; color: var(--suave); }
    .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
    .marcacion { overflow: hidden; display: flex; flex-direction: column; }
    .foto { aspect-ratio: 4 / 3; display: grid; place-items: center; background: #ece8e8; color: var(--suave); }
    .foto img { width: 100%; height: 100%; object-fit: cover; }
    .cuerpo { padding: 14px; display: grid; gap: 4px; }
    .fila { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    p { margin: 0; }
    .domicilio { font-weight: 700; }
    .fecha { font-size: 12px; color: var(--suave); }
    .distancia { color: var(--aviso); }
    .dentro { color: var(--ok); }
    .reloj { font-size: 12px; color: var(--suave); }
    blockquote { margin: 6px 0; padding: 8px 12px; border-left: 3px solid var(--borde); background: rgba(20, 16, 18, 0.04); border-radius: 0 10px 10px 0; font-style: italic; }
    .pie { display: flex; justify-content: center; align-items: center; gap: 12px; margin-top: 16px; color: var(--suave); font-size: 12px; }
  `,
})
export class Revision implements OnInit, OnDestroy {
  private readonly api = inject(Api);
  private readonly avisos = inject(Avisos);

  protected readonly fechaHora = fechaHoraEcuador;
  protected readonly datos = signal<PaginaDto<MarcacionAdminDto> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly decidiendo = signal<number | null>(null);
  /** id de marcación -> dirección temporal (blob:) de su foto. */
  protected readonly fotos = signal<Record<number, string>>({});
  /** Fotos que el servidor entregó pero el navegador no pudo dibujar (archivo dañado). */
  protected readonly fotosRotas = signal<Set<number>>(new Set());

  async ngOnInit(): Promise<void> {
    await this.cargar(1);
  }

  ngOnDestroy(): void {
    this.liberarFotos();
  }

  protected async cargar(pagina: number): Promise<void> {
    this.cargando.set(true);
    try {
      this.liberarFotos();
      const datos = await this.api.porRevisar(pagina);
      this.datos.set(datos);
      // Las fotos se piden aparte y en paralelo: la lista aparece al instante y cada foto se «enciende» al llegar.
      datos.items.filter((m) => m.tieneFoto).forEach((m) => void this.cargarFoto(m.id));
    } catch (e) {
      this.avisos.error(mensajeDe(e));
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarFoto(id: number): Promise<void> {
    try {
      const url = URL.createObjectURL(await this.api.foto(id));
      this.fotos.update((f) => ({ ...f, [id]: url }));
    } catch {
      /* si una foto falla, la tarjeta queda con su texto: no se interrumpe el resto */
    }
  }

  protected marcarFotoRota(id: number): void {
    this.fotosRotas.update((s) => new Set(s).add(id));
  }

  /** Cada foto cargada ocupa memoria del navegador hasta que se libera. */
  private liberarFotos(): void {
    Object.values(this.fotos()).forEach((url) => URL.revokeObjectURL(url));
    this.fotos.set({});
    this.fotosRotas.set(new Set());
  }

  protected async decidir(m: MarcacionAdminDto, resultado: 'OK' | 'SOSPECHOSA'): Promise<void> {
    this.decidiendo.set(m.id);
    try {
      const r = await this.api.revisar(m.id, resultado);
      this.avisos.ok(`${m.tecnicoNombre}: ${resultado === 'OK' ? 'aprobada' : 'rechazada'}` + (r.estadoDelPlan ? ` — visita ${etiquetaEstado(r.estadoDelPlan).toLowerCase()}` : ''));
      this.datos.update((d) => (d ? { ...d, items: d.items.filter((x) => x.id !== m.id), totalRegistros: d.totalRegistros - 1 } : d));
    } catch (e) {
      this.avisos.error(mensajeDe(e));
    } finally {
      this.decidiendo.set(null);
    }
  }
}
