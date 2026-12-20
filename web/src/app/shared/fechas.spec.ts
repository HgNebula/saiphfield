import { describe, expect, it } from 'vitest';
import { etiquetaEstado, fechaCorta, fechaHoraEcuador, hoyIso, sumarDias } from './fechas';

describe('fechas', () => {
  it('«hoy» se calcula en hora de Ecuador, no en la del navegador', () => {
    // 2026-12-01 02:00 UTC = 2026-11-30 21:00 en Ecuador (UTC-5): todavía es el día anterior
    expect(hoyIso(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11-30');
    expect(hoyIso(new Date('2026-12-01T12:00:00Z'))).toBe('2026-12-01');
  });

  it('sumar días cruza meses, años y febrero sin saltarse ninguno', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29'); // 2028 es bisiesto
    expect(sumarDias('2026-12-01', 0)).toBe('2026-12-01');
  });

  it('fechaCorta escribe día de la semana y fecha en español', () => {
    expect(fechaCorta('2026-12-03')).toMatch(/^jue\.? 03\/12\/2026$/);
  });

  it('las marcaciones llegan en UTC y se muestran en hora de Ecuador', () => {
    expect(fechaHoraEcuador('2026-12-03T15:20:00Z')).toMatch(/^03\/12\/2026,? 10:20$/);
  });

  it('las etiquetas de estado cambian los guiones bajos por espacios', () => {
    expect(etiquetaEstado('POR_REVISAR')).toBe('POR REVISAR');
    expect(etiquetaEstado('NO_REALIZADA')).toBe('NO REALIZADA');
  });
});
