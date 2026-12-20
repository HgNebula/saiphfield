import { describe, expect, it } from 'vitest';
import { metrosRestantes } from '../features/tecnico/rutas';
import { distanciaMetros, textoDistancia, textoDuracion } from './geo';
import { tamanoReducido } from './imagen';

describe('geo', () => {
  it('un grado de latitud son ~111 km y el mismo punto es 0', () => {
    expect(distanciaMetros({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeGreaterThan(110_500);
    expect(distanciaMetros({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeLessThan(111_700);
    expect(distanciaMetros({ lat: -2.17, lng: -79.92 }, { lat: -2.17, lng: -79.92 })).toBe(0);
  });

  it('formatea distancias y duraciones', () => {
    expect(textoDistancia(8)).toBe('8 m');
    expect(textoDistancia(847)).toBe('850 m');
    expect(textoDistancia(1250)).toMatch(/^1[.,]3 km$|^1[.,]2 km$/);
    expect(textoDuracion(20)).toBe('1 min');
    expect(textoDuracion(300)).toBe('5 min');
    expect(textoDuracion(3900)).toBe('1 h 05');
  });

  it('el camino restante baja a medida que la persona avanza por la ruta', () => {
    const ruta = [0, 0.001, 0.002, 0.003].map((lng) => ({ lat: 0, lng }));
    const alInicio = metrosRestantes(ruta, ruta[0]).restante;
    const aLaMitad = metrosRestantes(ruta, ruta[2]).restante;
    expect(alInicio).toBeGreaterThan(300);
    expect(aLaMitad).toBeLessThan(alInicio / 2 + 5);
    expect(metrosRestantes(ruta, ruta[3]).restante).toBeLessThan(1);
  });

  it('el desvío mide cuánto se alejó de la ruta', () => {
    const ruta = [0, 0.001, 0.002].map((lng) => ({ lat: 0, lng }));
    expect(metrosRestantes(ruta, { lat: 0.001, lng: 0.001 }).desvio).toBeGreaterThan(100);
  });

  it('las fotos se reducen conservando la proporción y nunca se agrandan', () => {
    expect(tamanoReducido(4000, 3000)).toEqual({ ancho: 1280, alto: 960 });
    expect(tamanoReducido(3000, 4000)).toEqual({ ancho: 960, alto: 1280 });
    expect(tamanoReducido(800, 600)).toEqual({ ancho: 800, alto: 600 });
  });
});
