// Los «modelos» son la forma de los datos que viajan entre la API (.NET) y Angular. Cada interfaz refleja un DTO de
// `src/SaiphField.Application/Dtos` (los nombres de campo van en camelCase porque así los serializa ASP.NET Core).
// Si un DTO cambia en la API, aquí TypeScript avisa en compilación qué pantallas hay que ajustar.

export type Rol = 'ADMIN' | 'COORDINADOR' | 'TECNICO';

export interface LoginRespuesta {
  exito: boolean;
  token: string;
  username: string;
  nombre: string;
}

export interface PaginaDto<T> {
  items: T[];
  pagina: number;
  totalPaginas: number;
  totalRegistros: number;
}

export interface TecnicoDto {
  id: number;
  username: string;
  nombre: string;
}

// ---- Domicilios ----
export interface DomicilioDto {
  id: number;
  codigo: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

export interface SolicitudDomicilio {
  codigo: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

// ---- Planes (asignación de rutas) ----
export type EstadoVisita = 'PENDIENTE' | 'EN_CURSO' | 'REALIZADA' | 'NO_REALIZADA' | 'POR_REVISAR';

export interface PlanAdminDto {
  planId: number;
  tecnico: string;
  tecnicoNombre: string;
  domicilioId: number;
  domicilioCodigo: string;
  domicilioNombre: string;
  fechaPlaneada: string; // yyyy-MM-dd
  estado: EstadoVisita;
  salidaPendiente: boolean;
  tieneMarcaciones: boolean;
}

export interface SolicitudPlan {
  tecnico: string;
  domicilioId: number;
  fechaPlaneada: string;
}

export interface SolicitudPlanCambio {
  tecnico?: string;
  domicilioId?: number;
  fechaPlaneada?: string;
}

export interface SolicitudRango {
  tecnico: string;
  domicilioId: number;
  fechaInicio: string;
  fechaFin: string;
  confirmar: boolean;
}

export interface ConflictoDeRango {
  fecha: string;
  tecnico: string;
}

export interface ResultadoRango {
  fechasACrear: string[];
  fechasConflicto: ConflictoDeRango[];
  creados: number;
}

// ---- Marcaciones (bandeja de revisión) ----
export interface MarcacionAdminDto {
  id: number;
  planId: number | null;
  tipo: 'ENTRADA' | 'SALIDA';
  tecnico: string;
  tecnicoNombre: string;
  domicilioId: number;
  domicilioNombre: string;
  distanciaMetros: number;
  validada: boolean;
  justificacion: string | null;
  tieneFoto: boolean;
  creadoEn: string; // ISO 8601 en UTC: cuándo LLEGÓ al servidor
  /** Cuándo la tomó el teléfono (solo si se envió sin conexión). */
  capturadoEn: string | null;
  /** La hora del teléfono no es creíble (futuro o muy antigua): hay que revisarla aunque esté dentro del margen. */
  relojSospechoso: boolean;
  revision: 'OK' | 'SOSPECHOSA' | null;
  revisadoPor: string | null;
}

export interface ResultadoRevision {
  marcacionId: number;
  revision: string;
  estadoDelPlan: string | null;
}

// ---- App del técnico (/api/mobile) ----
export interface PlanConDomicilioDto {
  planId: number;
  estado: EstadoVisita;
  salidaPendiente: boolean;
  fechaPlaneada: string; // yyyy-MM-dd
  domicilioId: number;
  codigo: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  latitud: number;
  longitud: number;
}

export interface MarcacionRespuesta {
  exito: boolean;
  tipo: 'ENTRADA' | 'SALIDA';
  validada: boolean;
  distanciaMetros: number;
  mensaje: string;
  relojSospechoso: boolean;
  /** El servidor ya tenía esta marcación (mismo clienteId): no se guardó otra vez. */
  duplicada: boolean;
}
