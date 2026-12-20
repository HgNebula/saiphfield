import { Injectable } from '@angular/core';
import { Punto, distanciaMetros } from '../../shared/geo';
import { OsrmRuta, RutaOsrm, parsearRutaOsrm } from '../../shared/ruta';

export interface RutaCalculada {
  /** Vértices del camino, de la posición actual al destino. */
  puntos: Punto[];
  metros: number;
  segundos: number;
  /** false = no hubo servicio de rutas (sin red): es solo una línea recta entre los dos puntos. */
  porCalles: boolean;
  /** Maniobras y geometría para la guía paso a paso. Solo existe cuando hubo servicio de rutas. */
  guia?: RutaOsrm;
}

/**
 * Metros que faltan para llegar, siguiendo el camino: se busca el vértice más cercano a la persona y se suma lo que
 * queda de ruta desde ahí. Es lo que permite que el número baje de forma natural mientras camina o conduce.
 */
export function metrosRestantes(ruta: Punto[], yo: Punto): { restante: number; desvio: number } {
  if (ruta.length === 0) return { restante: 0, desvio: 0 };
  let mejor = 0;
  let desvio = Infinity;
  ruta.forEach((p, i) => {
    const d = distanciaMetros(yo, p);
    if (d < desvio) {
      desvio = d;
      mejor = i;
    }
  });
  let restante = desvio;
  for (let i = mejor; i < ruta.length - 1; i++) restante += distanciaMetros(ruta[i], ruta[i + 1]);
  return { restante, desvio };
}

/**
 * Calcula el camino por calles con el servidor de demostración de OSRM (gratuito, sin clave, sin garantías: sirve para
 * practicar). Si no responde (sin red, caído, lento) se devuelve una línea recta, y la app sigue funcionando: el
 * seguimiento y el aviso de «llegaste» usan la distancia directa, que no necesita internet. En producción se usaría
 * un servicio propio o de pago (OSRM/Valhalla autoalojado, Azure Maps, etc.).
 */
@Injectable({ providedIn: 'root' })
export class Rutas {
  async calcular(desde: Punto, hasta: Punto): Promise<RutaCalculada> {
    const recta = (): RutaCalculada => {
      const metros = distanciaMetros(desde, hasta);
      return { puntos: [desde, hasta], metros, segundos: metros / 8, porCalles: false };
    };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return recta();
    try {
      const url =
        `https://router.project-osrm.org/route/v1/driving/${desde.lng},${desde.lat};${hasta.lng},${hasta.lat}` +
        '?overview=full&geometries=geojson&steps=true';
      const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!r.ok) return recta();
      const datos = (await r.json()) as { routes?: OsrmRuta[] };
      const ruta = datos.routes?.[0];
      if (!ruta?.geometry.coordinates.length) return recta();
      // GeoJSON viene como [longitud, latitud]; parsearRutaOsrm lo invierte y arma las maniobras («gira a la izquierda…»)
      const guia = parsearRutaOsrm(ruta);
      const puntos = guia.coords.map(([lat, lng]) => ({ lat, lng }));
      return { puntos, metros: ruta.distance, segundos: ruta.duration, porCalles: true, guia };
    } catch {
      return recta();
    }
  }
}
