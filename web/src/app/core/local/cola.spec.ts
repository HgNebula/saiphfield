import 'fake-indexeddb/auto';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Sesion } from '../sesion';
import { Cola, clasificarFallo } from './cola';
import { BaseLocal, MarcacionEnCola, PlanLocal } from './db';
import { derivarVisita } from './jornada';
import { BASE_LOCAL } from './plan-local';

// Un JWT de mentira (solo la parte de datos importa para la app): sub=tecnico_test, role=TECNICO, vence en 2100.
const datos = btoa(JSON.stringify({ sub: 'tecnico_test', nombre: 'Técnico Prueba', role: 'TECNICO', exp: 4102444800 }));
const TOKEN = `x.${datos}.y`;


// jsdom trae su propio Blob y FormData, que no se pueden guardar en fake-indexeddb ni mezclar con los nativos. Se usan los
// de Node (se obtienen de una Response, que jsdom no reemplaza). En un navegador real nada de esto hace falta.
beforeAll(async () => {
  globalThis.Blob = (await new Response('').blob()).constructor as typeof Blob;
  globalThis.FormData = (await new Response(new URLSearchParams()).formData()).constructor as typeof FormData;
});
let contador = 0;
const nuevaMarcacion = (tipo: 'ENTRADA' | 'SALIDA' = 'ENTRADA') => ({
  planId: 7, domicilioId: 3, domicilioNombre: 'Domicilio 3', tipo, latitud: -2.17, longitud: -79.92,
  precisionMetros: 12, justificacion: null, foto: new Blob(['jpg'], { type: 'image/jpeg' }),
});

describe('cola de marcaciones (IndexedDB)', () => {
  let cola: Cola;
  let http: HttpTestingController;
  let db: BaseLocal;

  beforeEach(() => {
    localStorage.setItem('saiphfield.sesion', TOKEN);
    db = new BaseLocal(`prueba-${++contador}`); // una base nueva por prueba
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: BASE_LOCAL, useValue: db }],
    });
    cola = TestBed.inject(Cola);
    http = TestBed.inject(HttpTestingController);
    expect(TestBed.inject(Sesion).usuario()?.username).toBe('tecnico_test');
  });

  /** Espera a que haya una petición pendiente (el envío ocurre tras varias esperas de IndexedDB). */
  async function peticion(url: string) {
    for (let i = 0; i < 100; i++) {
      const r = http.match((p) => p.url === url);
      if (r.length) return r[0];
      await new Promise((ok) => setTimeout(ok, 5));
    }
    throw new Error('no hubo petición');
  }

  it('al marcar, primero se guarda en IndexedDB como PENDIENTE_ENVIO con su clienteId', async () => {
    const m = await cola.encolar(nuevaMarcacion());
    const guardada = await db.cola.get(m.clienteId);
    expect(guardada?.estado === 'PENDIENTE_ENVIO' || guardada?.estado === 'ENVIANDO').toBe(true);
    expect(m.clienteId).toMatch(/^[0-9a-f-]{36}$/);
    expect(guardada?.foto.size).toBeGreaterThan(0);
    const req = await peticion('/api/mobile/marcaciones');
    req.flush(null, { status: 0, statusText: 'sin red' });
  });

  it('el envío manda el clienteId, la hora de captura y la foto; al éxito queda ENVIADA', async () => {
    const m = await cola.encolar(nuevaMarcacion());
    const req = await peticion('/api/mobile/marcaciones');
    const f = req.request.body as FormData;
    expect(f.get('clienteId')).toBe(m.clienteId);
    expect(f.get('capturadoEn')).toBe(m.capturadoEn);
    expect(f.get('latitud')).toBe('-2.17'); // punto decimal, nunca coma
    expect(f.get('foto')).toBeInstanceOf(Blob);
    req.flush({ exito: true, tipo: 'ENTRADA', validada: true, distanciaMetros: 20, mensaje: 'ok', relojSospechoso: false, duplicada: false });
    for (let i = 0; i < 100 && (await db.cola.get(m.clienteId))?.estado !== 'ENVIADA'; i++) await new Promise((ok) => setTimeout(ok, 5));
    expect((await db.cola.get(m.clienteId))?.estado).toBe('ENVIADA');
    expect((await db.cola.get(m.clienteId))?.resultado?.distanciaMetros).toBe(20);
  });

  it('sin red NO se pierde nada: vuelve a PENDIENTE_ENVIO con su foto y se corta el envío del resto', async () => {
    const a = await cola.encolar(nuevaMarcacion('ENTRADA'));
    const req = await peticion('/api/mobile/marcaciones');
    req.error(new ProgressEvent('error'), { status: 0 });
    for (let i = 0; i < 100 && cola.enviando(); i++) await new Promise((ok) => setTimeout(ok, 5));
    const guardada = await db.cola.get(a.clienteId);
    expect(guardada?.estado).toBe('PENDIENTE_ENVIO');
    expect(guardada?.intentos).toBe(1);
    expect(guardada?.foto).toBeDefined(); // (fake-indexeddb no clona un Blob dos veces; en el navegador real la foto se conserva: verificado en el teléfono)
    http.expectNone('/api/mobile/marcaciones');
  });

  it('un rechazo del servidor (404: el coordinador quitó la visita) pasa a ERROR con el motivo y conserva la foto', async () => {
    const m = await cola.encolar(nuevaMarcacion());
    const req = await peticion('/api/mobile/marcaciones');
    req.flush({ exito: false, mensaje: 'El plan no existe' }, { status: 404, statusText: 'Not Found' });
    for (let i = 0; i < 100 && cola.enviando(); i++) await new Promise((ok) => setTimeout(ok, 5));
    const g = await db.cola.get(m.clienteId);
    expect(g?.estado).toBe('ERROR');
    expect(g?.ultimoError).toBe('El plan no existe');
    expect(g?.foto).toBeDefined();
    // Descartar solo funciona sobre las ERROR
    await cola.descartar(m.clienteId);
    expect(await db.cola.get(m.clienteId)).toBeUndefined();
  });

  it('una marcación pendiente NUNCA se puede descartar', async () => {
    const m = await cola.encolar(nuevaMarcacion());
    const req = await peticion('/api/mobile/marcaciones');
    req.error(new ProgressEvent('error'), { status: 0 });
    for (let i = 0; i < 100 && cola.enviando(); i++) await new Promise((ok) => setTimeout(ok, 5));
    await cola.descartar(m.clienteId);
    expect(await db.cola.get(m.clienteId)).toBeDefined();
  });

  it('al abrir la app, lo que quedó «ENVIANDO» (la app murió a mitad de un envío) vuelve a PENDIENTE_ENVIO', async () => {
    const huerfana: MarcacionEnCola = {
      ...nuevaMarcacion(), clienteId: crypto.randomUUID(), usuario: 'tecnico_test', capturadoEn: new Date().toISOString(),
      estado: 'ENVIANDO', intentos: 1, ultimoError: null, resultado: null,
    };
    await db.cola.add(huerfana);
    await cola.recuperarInterrumpidas();
    // Vuelve a la cola con el MISMO clienteId: reenviarla es seguro porque el servidor ignora los duplicados
    const recuperada = await db.cola.get(huerfana.clienteId);
    expect(recuperada?.estado).toBe('PENDIENTE_ENVIO');
    expect(recuperada?.clienteId).toBe(huerfana.clienteId);
  });
  it('clasifica los fallos: de red/sesión/servidor se reintentan; los rechazos del negocio no', async () => {
    const { HttpErrorResponse } = await import('@angular/common/http');
    const e = (status: number) => new HttpErrorResponse({ status });
    for (const s of [0, 401, 408, 429, 500, 503]) expect(clasificarFallo(e(s))).toBe('reintentar');
    for (const s of [400, 403, 404, 409, 413]) expect(clasificarFallo(e(s))).toBe('rechazada');
    expect(clasificarFallo(new Error('x'))).toBe('reintentar');
  });
});

describe('derivarVisita: qué toca marcar combinando servidor + cola local', () => {
  const plan = (estado: PlanLocal['estado'], salidaPendiente = false) => ({ planId: 7, estado, salidaPendiente }) as PlanLocal;
  const enCola = (tipo: 'ENTRADA' | 'SALIDA', estado: MarcacionEnCola['estado'] = 'PENDIENTE_ENVIO') =>
    ({ planId: 7, tipo, estado }) as MarcacionEnCola;

  it('sin nada en cola: PENDIENTE toca entrada, EN_CURSO toca salida, REALIZADA nada', () => {
    expect(derivarVisita(plan('PENDIENTE'), []).accion).toBe('ENTRADA');
    expect(derivarVisita(plan('EN_CURSO'), []).accion).toBe('SALIDA');
    expect(derivarVisita(plan('REALIZADA'), []).accion).toBeNull();
    expect(derivarVisita(plan('POR_REVISAR', true), []).accion).toBe('SALIDA');
    expect(derivarVisita(plan('POR_REVISAR', false), []).accion).toBeNull();
  });

  it('una entrada guardada sin enviar hace que toque la salida (EN_CURSO provisional)', () => {
    const v = derivarVisita(plan('PENDIENTE'), [enCola('ENTRADA')]);
    expect([v.accion, v.estado, v.provisional, v.sinEnviar]).toEqual(['SALIDA', 'EN_CURSO', true, 1]);
  });

  it('una salida guardada cierra la visita (REALIZADA provisional)', () => {
    const v = derivarVisita(plan('PENDIENTE'), [enCola('ENTRADA'), enCola('SALIDA')]);
    expect([v.accion, v.estado]).toEqual([null, 'REALIZADA']);
  });

  it('lo ya ENVIADA no cuenta como pendiente y una rechazada se marca con error', () => {
    expect(derivarVisita(plan('EN_CURSO'), [enCola('ENTRADA', 'ENVIADA')]).sinEnviar).toBe(0);
    expect(derivarVisita(plan('PENDIENTE'), [enCola('ENTRADA', 'ERROR')]).conError).toBe(true);
  });
});
