import { Injectable, computed, inject } from '@angular/core';
import { EstadoVisita } from '../modelos';
import { Cola } from './cola';
import { MarcacionEnCola, PlanLocal } from './db';
import { PlanDelDia } from './plan-local';

export type Accion = 'ENTRADA' | 'SALIDA' | null;

/** Una visita tal como la ve la pantalla: el plan del servidor + lo que el teléfono ya hizo y aún no se envió. */
export interface Visita {
  plan: PlanLocal;
  /** Estado a mostrar (puede ser provisional si hay marcaciones sin enviar). */
  estado: EstadoVisita;
  /** Qué toca marcar ahora (null = nada: ya está completa o cerrada). */
  accion: Accion;
  /** Marcaciones de esta visita que esperan ser enviadas. */
  sinEnviar: number;
  /** Alguna marcación fue rechazada por el servidor (ver «Envíos»). */
  conError: boolean;
  /** El estado mostrado se dedujo de marcaciones locales, todavía no confirmadas por el servidor. */
  provisional: boolean;
}

/**
 * Regla pura (se prueba sin Angular): qué toca hacer en una visita y en qué estado «se ve», combinando el estado
 * que dio el servidor con las marcaciones que el teléfono guardó y todavía no envió.
 *
 *   servidor PENDIENTE                    -> toca ENTRADA
 *   servidor EN_CURSO                     -> toca SALIDA
 *   servidor POR_REVISAR + salidaPendiente-> toca SALIDA (la entrada fue fuera de rango; la salida aún falta)
 *   cualquier otro                        -> nada que marcar
 *
 * Las marcaciones pendientes se «aplican» encima: una entrada guardada hace que toque la salida (EN_CURSO), y una
 * salida guardada cierra la visita (REALIZADA provisional). El servidor tiene la última palabra al recibirlas.
 */
export function derivarVisita(plan: PlanLocal, cola: MarcacionEnCola[]): Visita {
  const delPlan = cola.filter((c) => c.planId === plan.planId);
  const sinEnviar = delPlan.filter((c) => c.estado === 'PENDIENTE_ENVIO' || c.estado === 'ENVIANDO');
  const hayEntrada = sinEnviar.some((c) => c.tipo === 'ENTRADA');
  const haySalida = sinEnviar.some((c) => c.tipo === 'SALIDA');

  let accion: Accion =
    plan.estado === 'PENDIENTE' ? 'ENTRADA'
    : plan.estado === 'EN_CURSO' || (plan.estado === 'POR_REVISAR' && plan.salidaPendiente) ? 'SALIDA'
    : null;
  let estado = plan.estado;
  let provisional = false;

  if (haySalida) {
    accion = null;
    if (plan.estado !== 'POR_REVISAR') estado = 'REALIZADA';
    provisional = true;
  } else if (hayEntrada && accion === 'ENTRADA') {
    accion = 'SALIDA';
    estado = 'EN_CURSO';
    provisional = true;
  }

  return { plan, estado, accion, sinEnviar: sinEnviar.length, conError: delPlan.some((c) => c.estado === 'ERROR'), provisional };
}

/** Plan del día + cola, combinados. Es lo que leen las tres pantallas principales. */
@Injectable({ providedIn: 'root' })
export class Jornada {
  private readonly plan = inject(PlanDelDia);
  private readonly cola = inject(Cola);

  readonly visitas = computed(() => this.plan.visitas().map((p) => derivarVisita(p, this.cola.items())));
  readonly total = computed(() => this.visitas().length);
  readonly hechas = computed(() => this.visitas().filter((v) => v.estado === 'REALIZADA').length);
  /** La siguiente visita en la que hay algo que marcar. */
  readonly siguiente = computed(() => this.visitas().find((v) => v.accion !== null) ?? null);

  visita(planId: number): Visita | undefined {
    return this.visitas().find((v) => v.plan.planId === planId);
  }
}
