import { describe, expect, it } from 'vitest';
import {
  Coord, OsrmRuta, acumulados, formatoDistancia, formatoDuracion, hablado, horaDeLlegada, parsearRutaOsrm, proyectarEnRuta,
  rumboEntre, siguientePaso, textoPaso, trayectoSimulado,
} from './ruta';

// Una ruta inventada: 1 km hacia el este, con una curva a la izquierda (norte) de 500 m. 0,001° de longitud ≈ 111 m en el ecuador.
const L = (lng: number, lat = 0): Coord => [lat, lng];
const ruta: Coord[] = [L(0), L(0.0045), L(0.009), L(0.009, 0.0045)];

describe('ruta: geometría', () => {
  it('acumula distancias por vértice, empezando en 0', () => {
    const a = acumulados(ruta);
    expect(a[0]).toBe(0);
    expect(a[1]).toBeGreaterThan(495);
    expect(a[1]).toBeLessThan(505);
    expect(a[3]).toBeGreaterThan(1490);
  });

  it('proyecta sobre el SEGMENTO, no sobre el vértice: en una recta larga no hay falsos desvíos', () => {
    const a = acumulados(ruta);
    const p = proyectarEnRuta(ruta, a, L(0.00225)); // a mitad del primer tramo, sobre la línea
    expect(p.indice).toBe(0);
    expect(p.desviacion).toBeLessThan(1);
    expect(p.avance).toBeGreaterThan(245);
    expect(p.avance).toBeLessThan(255);
  });

  it('mide cuánto se alejó de la ruta (desvío)', () => {
    const a = acumulados(ruta);
    const p = proyectarEnRuta(ruta, a, L(0.00225, 0.0005)); // ~55 m al norte de la línea
    expect(p.desviacion).toBeGreaterThan(50);
    expect(p.desviacion).toBeLessThan(60);
  });

  it('no salta a otro tramo que pasa por el mismo lugar: primero busca cerca del último tramo', () => {
    const vuelta: Coord[] = [L(0), L(0.009), L(0.009, 0.0005), L(0)]; // ida y vuelta casi superpuestas
    const a = acumulados(vuelta);
    const yendo = proyectarEnRuta(vuelta, a, L(0.004, 0.00001), 0);
    expect(yendo.indice).toBe(0);
  });

  it('si queda lejos del tramo conocido (> 80 m) busca en toda la ruta', () => {
    const a = acumulados(ruta);
    const p = proyectarEnRuta(ruta, a, L(0.009, 0.003), 0);
    expect(p.indice).toBe(2);
  });

  it('el rumbo: norte 0°, este 90°, sur 180°, oeste 270°', () => {
    expect(Math.round(rumboEntre(L(0), L(0, 0.01)))).toBe(0);
    expect(Math.round(rumboEntre(L(0), L(0.01)))).toBe(90);
    expect(Math.round(rumboEntre(L(0), L(0, -0.01)))).toBe(180);
    expect(Math.round(rumboEntre(L(0), L(-0.01)))).toBe(270);
  });

  it('el trayecto simulado empieza y termina en la ruta y avanza ~25 m por punto', () => {
    const t = trayectoSimulado(ruta, 25);
    expect(t[0]).toEqual(ruta[0]);
    expect(t[t.length - 1]).toEqual(ruta[3]);
    expect(t.length).toBeGreaterThan(55);
    expect(t.length).toBeLessThan(65);
  });
});

describe('ruta: respuesta de OSRM y maniobras', () => {
  const osrm: OsrmRuta = {
    distance: 1500, duration: 240,
    geometry: { coordinates: ruta.map(([lat, lng]) => [lng, lat] as [number, number]) },
    legs: [{ steps: [
      { distance: 900, name: 'Av. Principal', maneuver: { type: 'depart' } },
      { distance: 600, name: 'Calle Sexta', maneuver: { type: 'turn', modifier: 'left' } },
      { distance: 0, name: '', maneuver: { type: 'arrive', modifier: 'right' } },
    ] }],
  };

  it('invierte [lng,lat] a [lat,lng] y calcula la escala entre la distancia de OSRM y la geométrica', () => {
    const r = parsearRutaOsrm(osrm);
    expect(r.coords[1]).toEqual([0, 0.0045]);
    expect(r.escala).toBeGreaterThan(0.95);
    expect(r.escala).toBeLessThan(1.05);
  });

  it('cada paso sabe a cuántos metros del origen ocurre', () => {
    const r = parsearRutaOsrm(osrm);
    expect(r.pasos.map((p) => p.inicio)).toEqual([0, 900, 1500]);
  });

  it('la siguiente maniobra y los metros que faltan', () => {
    const r = parsearRutaOsrm(osrm);
    const a = siguientePaso(r, 500);
    expect(a.paso.tipo).toBe('turn');
    expect(a.metros).toBe(400);
    const b = siguientePaso(r, 1200);
    expect(b.paso.tipo).toBe('arrive');
    expect(b.metros).toBe(300);
    expect(siguientePaso(r, 99999).metros).toBe(0); // pasada la llegada no queda nada
  });

  it('sin pasos, la «siguiente maniobra» es la llegada', () => {
    const r = parsearRutaOsrm({ ...osrm, legs: [] });
    expect(siguientePaso(r, 10).paso.tipo).toBe('arrive');
  });

  it('textos en español para giros, llegada, rotonda y salida', () => {
    expect(textoPaso({ inicio: 0, tipo: 'turn', modificador: 'left', nombre: 'Calle Sexta', salida: null }).texto).toBe('Gira a la izquierda por Calle Sexta');
    expect(textoPaso({ inicio: 0, tipo: 'turn', modificador: 'sharp right', nombre: '', salida: null }).texto).toBe('Gira cerrado a la derecha');
    expect(textoPaso({ inicio: 0, tipo: 'arrive', modificador: 'right', nombre: '', salida: null }).texto).toBe('Llegarás a tu destino (a tu derecha)');
    expect(textoPaso({ inicio: 0, tipo: 'roundabout', modificador: null, nombre: '', salida: 2 }).texto).toBe('En la rotonda toma la salida 2');
    expect(textoPaso({ inicio: 0, tipo: 'depart', modificador: null, nombre: '', salida: null }).texto).toBe('Inicia la ruta');
    expect(textoPaso({ inicio: 0, tipo: 'new name', modificador: 'straight', nombre: 'Av. X', salida: null }).texto).toBe('Continúa recto por Av. X');
  });
});

describe('ruta: formatos', () => {
  it('distancias: se redondean para que el número no parpadee', () => {
    expect(formatoDistancia(4)).toBe('10 m');
    expect(formatoDistancia(87)).toBe('90 m');
    expect(formatoDistancia(340)).toBe('350 m');
    expect(formatoDistancia(1250)).toMatch(/^1,[23] km$/);
  });

  it('duraciones y hora de llegada', () => {
    expect(formatoDuracion(20)).toBe('1 min');
    expect(formatoDuracion(480)).toBe('8 min');
    expect(formatoDuracion(3900)).toBe('1 h 05 min');
    const ahora = new Date('2026-12-02T10:00:00');
    expect(horaDeLlegada(600, ahora)).toMatch(/^10:10$/);
  });

  it('para la voz: «120 m» se lee «120 metros»', () => {
    expect(hablado('120 m')).toBe('120 metros');
    expect(hablado('1,2 km')).toBe('1,2 kilómetros');
  });
});
