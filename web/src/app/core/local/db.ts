import Dexie, { Table } from 'dexie';
import { EstadoVisita } from '../modelos';

// =====================================================================================================
// Base local del teléfono (IndexedDB, con Dexie). Es la ÚNICA fuente de verdad de la zona del técnico:
// las pantallas leen de aquí, nunca directo de la API, y lo que el técnico hace se escribe aquí PRIMERO.
//
//   plan   Copia del plan de hoy (un registro por visita). Se actualiza cuando hay red.
//   cola   Cola de marcaciones (y su foto) esperando ser enviadas. NUNCA se borra por un error de sesión.
//   meta   Pares clave/valor chicos (última sincronización, desfase del reloj...).
//
// VERSIONADO (riesgo 5 de la documentación): cada cambio de esquema es una `version(n)` NUEVA con su `upgrade`; las
// anteriores no se editan. Dexie migra los datos existentes, así que actualizar la app no vacía la cola.
// =====================================================================================================

export type EstadoEnvio = 'PENDIENTE_ENVIO' | 'ENVIANDO' | 'ENVIADA' | 'ERROR';

/** Una visita del plan, tal como la devuelve la API, más la clave domicilio (usuario + plan). */
export interface PlanLocal {
  /** `${usuario}|${planId}`: así dos usuarios que comparten el teléfono no mezclan datos. */
  clave: string;
  usuario: string;
  planId: number;
  fecha: string; // yyyy-MM-dd
  estado: EstadoVisita;
  salidaPendiente: boolean;
  domicilioId: number;
  codigo: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

export interface ResultadoLocal {
  validada: boolean;
  distanciaMetros: number;
  mensaje: string;
  relojSospechoso: boolean;
}

/** Una marcación hecha en el teléfono. `clienteId` es el GUID que hace seguros los reintentos (idempotencia). */
export interface MarcacionEnCola {
  clienteId: string;
  usuario: string;
  planId: number;
  domicilioId: number;
  /** Nombre del domicilio, copiado para poder mostrar la cola aunque el plan ya no esté en la base local. */
  domicilioNombre: string;
  tipo: 'ENTRADA' | 'SALIDA';
  latitud: number;
  longitud: number;
  precisionMetros: number | null;
  justificacion: string | null;
  /** Cuándo se tomó (ISO 8601 UTC, del reloj del teléfono). El servidor guarda además cuándo LLEGÓ. */
  capturadoEn: string;
  foto: Blob;
  estado: EstadoEnvio;
  intentos: number;
  /** Motivo legible del último fallo (para mostrarlo; el técnico no pierde ni foto ni coordenadas). */
  ultimoError: string | null;
  /** Quién la envió: la pantalla (app abierta) o el service worker (Background Sync, app cerrada). Solo informativo. */
  via?: 'pagina' | 'segundo-plano';
  /** Qué respondió el servidor (distancia, si quedó validada...). */
  resultado: ResultadoLocal | null;
}

export interface Meta {
  clave: string;
  valor: unknown;
}

export class BaseLocal extends Dexie {
  plan!: Table<PlanLocal, string>;
  cola!: Table<MarcacionEnCola, string>;
  meta!: Table<Meta, string>;

  constructor(nombre = 'saiphfield-local') {
    super(nombre);
    // Solo se indexa por lo que se consulta. La foto (Blob) NO se indexa.
    this.version(1).stores({
      plan: 'clave, usuario, fecha',
      cola: 'clienteId, usuario, estado, planId, capturadoEn',
      meta: 'clave',
    });
  }
}
