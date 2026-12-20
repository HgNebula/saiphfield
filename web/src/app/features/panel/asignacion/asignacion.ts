import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, mensajeDe } from '../../../core/api';
import { Avisos } from '../../../core/avisos';
import { DomicilioDto, TecnicoDto, PaginaDto, PlanAdminDto, ResultadoRango } from '../../../core/modelos';
import { etiquetaEstado, fechaCorta, hoyIso, sumarDias } from '../../../shared/fechas';

/**
 * «Asignación de rutas»: qué técnico visita qué domicilio qué día.
 * Todo el estado de la pantalla son SEÑALES (`signal`): cuando una cambia, Angular repinta solo lo que la usa.
 */
@Component({
  selector: 'app-asignacion',
  imports: [FormsModule],
  templateUrl: './asignacion.html',
  styleUrl: './asignacion.css',
})
export class Asignacion implements OnInit {
  private readonly api = inject(Api);
  private readonly avisos = inject(Avisos);

  protected readonly etiquetaEstado = etiquetaEstado;
  protected readonly fechaCorta = fechaCorta;

  // ---- lista ----
  protected readonly datos = signal<PaginaDto<PlanAdminDto> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly desde = signal(sumarDias(hoyIso(), -7));
  protected readonly hasta = signal(sumarDias(hoyIso(), 14));
  protected readonly numeroDePagina = signal(1);

  // ---- catálogos para los selectores ----
  protected readonly tecnicos = signal<TecnicoDto[]>([]);
  protected readonly domicilios = signal<DomicilioDto[]>([]);

  // ---- ventana «Nueva asignación» ----
  protected readonly nuevaAbierta = signal(false);
  protected readonly modo = signal<'dia' | 'rango'>('dia');
  protected readonly fTecnico = signal('');
  protected readonly fDomicilio = signal<number | null>(null);
  protected readonly fFecha = signal(hoyIso());
  protected readonly fInicio = signal(hoyIso());
  protected readonly fFin = signal(sumarDias(hoyIso(), 6));
  protected readonly vistaPrevia = signal<ResultadoRango | null>(null);
  protected readonly guardando = signal(false);
  protected readonly errorVentana = signal<string | null>(null);

  // ---- ventana «Editar» y confirmación de «Eliminar» ----
  protected readonly editando = signal<PlanAdminDto | null>(null);
  protected readonly eTecnico = signal('');
  protected readonly eDomicilio = signal<number | null>(null);
  protected readonly eFecha = signal('');
  protected readonly porEliminar = signal<PlanAdminDto | null>(null);

  async ngOnInit(): Promise<void> {
    // Los selectores y la lista se piden a la vez: no hay motivo para esperar uno antes del otro.
    await Promise.all([this.cargarCatalogos(), this.cargar()]);
  }

  private async cargarCatalogos(): Promise<void> {
    try {
      const [tecnicos, domicilios] = await Promise.all([this.api.tecnicos(), this.api.domicilios()]);
      this.tecnicos.set(tecnicos);
      this.domicilios.set(domicilios);
    } catch (e) {
      this.avisos.error(mensajeDe(e));
    }
  }

  protected async cargar(pagina = 1): Promise<void> {
    this.cargando.set(true);
    try {
      this.numeroDePagina.set(pagina);
      this.datos.set(await this.api.planes(this.desde(), this.hasta(), pagina));
    } catch (e) {
      this.avisos.error(mensajeDe(e));
    } finally {
      this.cargando.set(false);
    }
  }

  // ---------- Nueva asignación ----------
  protected abrirNueva(): void {
    this.errorVentana.set(null);
    this.vistaPrevia.set(null);
    this.nuevaAbierta.set(true);
  }

  /** Cualquier cambio en el formulario invalida la vista previa: ya no corresponde a lo que se ve en los campos. */
  protected invalidarVistaPrevia(): void {
    this.vistaPrevia.set(null);
  }

  protected get formularioCompleto(): boolean {
    const base = !!this.fTecnico() && this.fDomicilio() !== null;
    return this.modo() === 'dia' ? base && !!this.fFecha() : base && !!this.fInicio() && !!this.fFin();
  }

  protected async crearUnDia(): Promise<void> {
    await this.ejecutar(async () => {
      await this.api.crearPlan({ tecnico: this.fTecnico(), domicilioId: this.fDomicilio()!, fechaPlaneada: this.fFecha() });
      this.avisos.ok('Asignación creada');
    });
  }

  /** Paso 1 del rango: pregunta a la API qué pasaría, sin escribir nada. */
  protected async verVistaPrevia(): Promise<void> {
    this.guardando.set(true);
    this.errorVentana.set(null);
    try {
      this.vistaPrevia.set(await this.api.rango(this.solicitudDeRango(false)));
    } catch (e) {
      this.errorVentana.set(mensajeDe(e));
    } finally {
      this.guardando.set(false);
    }
  }

  /** Paso 2 del rango: ahora sí se crean los días libres (los que chocan se omiten). */
  protected async confirmarRango(): Promise<void> {
    await this.ejecutar(async () => {
      const r = await this.api.rango(this.solicitudDeRango(true));
      this.avisos.ok(`Se crearon ${r.creados} asignaciones` + (r.fechasConflicto.length ? ` (${r.fechasConflicto.length} omitidas por conflicto)` : ''));
    });
  }

  private solicitudDeRango(confirmar: boolean) {
    return { tecnico: this.fTecnico(), domicilioId: this.fDomicilio()!, fechaInicio: this.fInicio(), fechaFin: this.fFin(), confirmar };
  }

  /** Ejecuta una acción de guardado: bloquea los botones, muestra el error en la ventana y, si sale bien, cierra y recarga. */
  private async ejecutar(accion: () => Promise<void>): Promise<void> {
    this.guardando.set(true);
    this.errorVentana.set(null);
    try {
      await accion();
      this.nuevaAbierta.set(false);
      this.editando.set(null);
      await this.cargar(this.numeroDePagina());
    } catch (e) {
      this.errorVentana.set(mensajeDe(e));
    } finally {
      this.guardando.set(false);
    }
  }

  // ---------- Editar ----------
  protected abrirEditar(plan: PlanAdminDto): void {
    this.errorVentana.set(null);
    this.eTecnico.set(plan.tecnico);
    this.eDomicilio.set(plan.domicilioId);
    this.eFecha.set(plan.fechaPlaneada);
    this.editando.set(plan);
  }

  protected async guardarEdicion(): Promise<void> {
    const plan = this.editando();
    if (!plan) return;
    await this.ejecutar(async () => {
      await this.api.actualizarPlan(plan.planId, { tecnico: this.eTecnico(), domicilioId: this.eDomicilio() ?? undefined, fechaPlaneada: this.eFecha() });
      this.avisos.ok('Asignación actualizada');
    });
  }

  // ---------- Eliminar ----------
  protected async eliminar(): Promise<void> {
    const plan = this.porEliminar();
    if (!plan) return;
    this.guardando.set(true);
    try {
      await this.api.eliminarPlan(plan.planId);
      this.avisos.ok('Asignación eliminada');
      this.porEliminar.set(null);
      await this.cargar(this.numeroDePagina());
    } catch (e) {
      this.avisos.error(mensajeDe(e));
      this.porEliminar.set(null);
    } finally {
      this.guardando.set(false);
    }
  }
}
