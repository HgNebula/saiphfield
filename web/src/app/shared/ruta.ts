// Lógica de la navegación por ruta (tipo GPS). Todo es PURO (sin Angular ni red) para poder probarlo con rutas inventadas
// sin salir a caminar.
import { distanciaMetros } from './geo';

/** [latitud, longitud] (el orden que usa Leaflet; OSRM trae [longitud, latitud] y se invierte al leer). */
export type Coord = [number, number];

export interface Paso {
  /** Metros desde el origen hasta donde ocurre la maniobra de este paso. */
  inicio: number;
  tipo: string;
  modificador: string | null;
  nombre: string;
  salida: number | null;
}

export interface RutaOsrm {
  coords: Coord[];
  /** Distancia acumulada (m) en cada vértice; acum[0] = 0. */
  acum: number[];
  pasos: Paso[];
  distancia: number;
  duracion: number;
  /** La distancia geométrica (Haversine) y la de OSRM difieren un poco; esta escala las iguala. */
  escala: number;
}

/** Lo que devuelve OSRM (solo lo que se usa). */
export interface OsrmRuta {
  distance: number;
  duration: number;
  geometry: { coordinates: [number, number][] };
  legs?: { steps?: { distance: number; name?: string; maneuver?: { type?: string; modifier?: string; exit?: number } }[] }[];
}

const METROS_POR_GRADO = 111320;
const RAD = Math.PI / 180;
const dist = (a: Coord, b: Coord) => distanciaMetros({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] });

/** Distancia acumulada (m) en cada vértice de la polilínea. */
export function acumulados(coords: Coord[]): number[] {
  const acum = [0];
  for (let i = 1; i < coords.length; i++) acum.push(acum[i - 1] + dist(coords[i - 1], coords[i]));
  return acum;
}

const aMetros = (c: Coord, lat0: number) => ({ x: c[1] * Math.cos(lat0 * RAD) * METROS_POR_GRADO, y: c[0] * METROS_POR_GRADO });

/** Distancia de un punto a un segmento y la fracción t (0..1) del punto más cercano, en metros locales. */
function distanciaASegmento(p: Coord, a: Coord, b: Coord): { distancia: number; t: number } {
  const P = aMetros(p, p[0]), A = aMetros(a, p[0]), B = aMetros(b, p[0]);
  const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((P.x - A.x) * dx + (P.y - A.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return { distancia: Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy)), t };
}

export interface Proyeccion {
  indice: number;
  t: number;
  punto: Coord;
  /** A cuántos metros está de la línea (para detectar que se salió). */
  desviacion: number;
  /** Cuánto ha avanzado sobre la ruta, en metros geométricos. */
  avance: number;
}

/**
 * Proyecta la posición del GPS sobre la ruta: en qué tramo va, cuánto ha avanzado y a cuántos metros está de la línea.
 * Se busca en proyección sobre SEGMENTOS (no el vértice más cercano): en una recta larga los vértices están a cientos de
 * metros y daría falsos desvíos. Primero se mira cerca del último tramo conocido (rápido y evita saltar a otro tramo que
 * pasa por el mismo lugar); si queda lejos (> 80 m) se busca en toda la ruta.
 */
export function proyectarEnRuta(coords: Coord[], acum: number[], pos: Coord, desde = 0): Proyeccion {
  const n = coords.length;
  if (n < 2) return { indice: 0, t: 0, punto: coords[0] ?? pos, desviacion: 0, avance: 0 };

  const mejorEn = (inicio: number, fin: number) => {
    let mejor: { distancia: number; t: number; indice: number } | null = null;
    for (let i = Math.max(0, inicio); i <= Math.min(n - 2, fin); i++) {
      const r = distanciaASegmento(pos, coords[i], coords[i + 1]);
      if (!mejor || r.distancia < mejor.distancia) mejor = { ...r, indice: i };
    }
    return mejor;
  };

  let m = mejorEn(desde - 2, desde + 60);
  if (!m || m.distancia > 80) {
    const global = mejorEn(0, n - 2);
    if (global && (!m || global.distancia < m.distancia)) m = global;
  }
  const a = coords[m!.indice], b = coords[m!.indice + 1];
  return {
    indice: m!.indice,
    t: m!.t,
    punto: [a[0] + (b[0] - a[0]) * m!.t, a[1] + (b[1] - a[1]) * m!.t],
    desviacion: m!.distancia,
    avance: acum[m!.indice] + m!.t * (acum[m!.indice + 1] - acum[m!.indice]),
  };
}

/** Rumbo (grados, 0 = norte, horario) de a hacia b. */
export function rumboEntre(a: Coord, b: Coord): number {
  const f1 = a[0] * RAD, f2 = b[0] * RAD, dl = (b[1] - a[1]) * RAD;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return ((Math.atan2(y, x) / RAD) + 360) % 360;
}

/** Convierte la respuesta de OSRM en lo que usa la pantalla. */
export function parsearRutaOsrm(ruta: OsrmRuta): RutaOsrm {
  const coords = ruta.geometry.coordinates.map(([lng, lat]) => [lat, lng] as Coord);
  const acum = acumulados(coords);
  const pasos: Paso[] = [];
  let inicio = 0;
  for (const leg of ruta.legs ?? []) {
    for (const s of leg.steps ?? []) {
      pasos.push({ inicio, tipo: s.maneuver?.type ?? 'continue', modificador: s.maneuver?.modifier ?? null, nombre: s.name ?? '', salida: s.maneuver?.exit ?? null });
      inicio += s.distance;
    }
  }
  const total = acum[acum.length - 1] || 1;
  return { coords, acum, pasos, distancia: ruta.distance, duracion: ruta.duration, escala: ruta.distance / total };
}

/** La próxima maniobra que falta por hacer y a cuántos metros está. `avanceMetros` va en metros de OSRM (avance × escala). */
export function siguientePaso(ruta: RutaOsrm, avanceMetros: number): { paso: Paso; metros: number } {
  const llegada: Paso = { inicio: ruta.distancia, tipo: 'arrive', modificador: null, nombre: '', salida: null };
  const paso = ruta.pasos.find((p) => p.inicio > avanceMetros + 2) ?? ruta.pasos[ruta.pasos.length - 1] ?? llegada;
  return { paso, metros: Math.max(0, paso.inicio - avanceMetros) };
}

const GIROS: Record<string, { icono: string; texto: string }> = {
  left: { icono: '↰', texto: 'Gira a la izquierda' },
  right: { icono: '↱', texto: 'Gira a la derecha' },
  'slight left': { icono: '↖', texto: 'Gira levemente a la izquierda' },
  'slight right': { icono: '↗', texto: 'Gira levemente a la derecha' },
  'sharp left': { icono: '↲', texto: 'Gira cerrado a la izquierda' },
  'sharp right': { icono: '↳', texto: 'Gira cerrado a la derecha' },
  uturn: { icono: '↶', texto: 'Haz un retorno' },
  straight: { icono: '↑', texto: 'Continúa recto' },
};

/** Texto en español + símbolo de una maniobra de OSRM. */
export function textoPaso(paso: Paso): { icono: string; texto: string } {
  const via = paso.nombre ? ` por ${paso.nombre}` : '';
  switch (paso.tipo) {
    case 'depart':
      return { icono: '➤', texto: paso.nombre ? `Sal por ${paso.nombre}` : 'Inicia la ruta' };
    case 'arrive': {
      const lado = paso.modificador?.includes('left') ? ' (a tu izquierda)' : paso.modificador?.includes('right') ? ' (a tu derecha)' : '';
      return { icono: '⚑', texto: `Llegarás a tu destino${lado}` };
    }
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn':
      return { icono: '⟳', texto: paso.salida ? `En la rotonda toma la salida ${paso.salida}` : 'Entra a la rotonda' };
    case 'merge':
      return { icono: '⤵', texto: `Incorpórate${via}` };
    case 'fork':
      return paso.modificador?.includes('left') ? { icono: '↖', texto: `Mantente a la izquierda${via}` } : { icono: '↗', texto: `Mantente a la derecha${via}` };
    case 'on ramp':
    case 'off ramp': {
      const g = GIROS[paso.modificador ?? ''] ?? GIROS['straight'];
      return { icono: g.icono, texto: `Toma la salida${via}` };
    }
    default: {
      const g = GIROS[paso.modificador ?? ''] ?? GIROS['straight'];
      return { icono: g.icono, texto: `${g.texto}${via}` };
    }
  }
}

/** «350 m» / «1,2 km». Los metros se redondean a 10 (a 50 si son más de 300) para que no parpadeen. */
export function formatoDistancia(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  const paso = m > 300 ? 50 : 10;
  return `${Math.max(paso, Math.round(m / paso) * paso)} m`;
}

/** «8 min» / «1 h 05 min». */
export function formatoDuracion(segundos: number): string {
  const min = Math.max(1, Math.round(segundos / 60));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** «14:32»: la hora a la que se llega, dentro de `segundos`. */
export function horaDeLlegada(segundos: number, ahora: Date = new Date()): string {
  return new Date(ahora.getTime() + segundos * 1000).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Para la voz: «120 m» -> «120 metros», «1,2 km» -> «1,2 kilómetros». */
export function hablado(distancia: string): string {
  return distancia.replace(/\bkm\b/, 'kilómetros').replace(/\bm\b/, 'metros');
}

/** Puntos a lo largo de la ruta cada `pasoMetros`: sirve para simular un recorrido (modo demo). */
export function trayectoSimulado(coords: Coord[], pasoMetros = 25): Coord[] {
  const acum = acumulados(coords);
  const total = acum[acum.length - 1];
  const puntos: Coord[] = [];
  let i = 0;
  for (let d = 0; d <= total; d += pasoMetros) {
    while (i < coords.length - 2 && acum[i + 1] < d) i++;
    const seg = acum[i + 1] - acum[i] || 1;
    const t = Math.min(1, (d - acum[i]) / seg);
    puntos.push([coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t]);
  }
  puntos.push(coords[coords.length - 1]);
  return puntos;
}
