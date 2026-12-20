// Utilidades de fechas. La API usa fechas «yyyy-MM-dd» (sin hora) para los planes y ISO 8601 en UTC para las marcaciones.
// Todo se muestra en hora de Ecuador (UTC-5, sin horario de verano), igual que hace la API para definir «hoy».

const ZONA = 'America/Guayaquil';

/** Hoy en Ecuador como «yyyy-MM-dd» (el formato 'en-CA' de Intl es justamente año-mes-día). */
export function hoyIso(ahora: Date = new Date()): string {
  return ahora.toLocaleDateString('en-CA', { timeZone: ZONA });
}

/** Suma (o resta) días a una fecha «yyyy-MM-dd». Se hace en UTC para que el cambio de hora local no afecte. */
export function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

/** «2026-12-03» -> «jue 03/12/2026». */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('es-EC', { weekday: 'short', timeZone: 'UTC' });
  return `${diaSemana} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
}

/** «2026-12-03T15:20:00Z» -> «03/12/2026 10:20» en hora de Ecuador. */
export function fechaHoraEcuador(isoUtc: string): string {
  return new Date(isoUtc).toLocaleString('es-EC', {
    timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

/** «POR_REVISAR» -> «POR REVISAR». */
export function etiquetaEstado(estado: string): string {
  return estado.replaceAll('_', ' ');
}
