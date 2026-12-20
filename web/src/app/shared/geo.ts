// Geografía mínima para la app del técnico. OJO: la distancia que se calcula aquí es solo una AYUDA visual
// (cuánto falta para llegar). La que vale para validar una marcación es la que calcula el servidor (Haversine, 200 m).

const R = 6371008.8; // radio medio de la Tierra, en metros
const rad = (grados: number) => (grados * Math.PI) / 180;

export interface Punto {
  lat: number;
  lng: number;
}

/** Margen de la geocerca (el mismo valor que usa el servidor). Aquí solo sirve para avisar «ya llegaste». */
export const MARGEN_METROS = 200;

/** Distancia en metros entre dos puntos sobre la esfera (fórmula de Haversine). */
export function distanciaMetros(a: Punto, b: Punto): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** «850 m», «1,2 km». Por debajo de 1 km se redondea de 10 en 10 para que el número no «tiemble» con el GPS. */
export function textoDistancia(metros: number): string {
  if (metros < 1000) return `${metros < 20 ? Math.round(metros) : Math.round(metros / 10) * 10} m`;
  return `${(metros / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} km`;
}

/** «4 min», «1 h 05». */
export function textoDuracion(segundos: number): string {
  const min = Math.max(1, Math.round(segundos / 60));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
