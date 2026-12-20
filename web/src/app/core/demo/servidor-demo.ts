// «Servidor» de la DEMO: atiende dentro del navegador las mismas rutas que la API de ASP.NET Core.
//
// Cada manejador es la traducción a TypeScript del servicio C# correspondiente (src/SaiphField.Application/Servicios):
// mismas validaciones, mismos mensajes y mismos códigos HTTP (400 regla de negocio, 401, 403, 404, 409), y con la
// misma forma de respuesta de error `{ exito: false, mensaje }`. Por eso las pantallas no notan la diferencia.
//
// Lo que NO se simula (se explica en el repositorio): la firma del JWT, el hash BCrypt de las claves, el límite de
// intentos y el envío en segundo plano del service worker. La seguridad real vive en el servidor real.

import type { HttpRequest } from '@angular/common/http';
import type { Database, SqlValue } from 'sql.js';
import { hoyIso, sumarDias } from '../../shared/fechas';
import { leerDatosDelToken, UsuarioSesion } from '../sesion';
import { base, distanciaMetros, ejecutar, enTransaccion, fila, filas, guardar } from './base-demo';

export class ErrorApi extends Error {
  constructor(readonly estado: number, mensaje: string) {
    super(mensaje);
  }
}
const regla = (m: string) => new ErrorApi(400, m); // ReglaDeNegocioException
const noEncontrado = (m: string) => new ErrorApi(404, m); // NoEncontradoException
const conflicto = (m: string) => new ErrorApi(409, m); // ConflictoException
const prohibido = (m: string) => new ErrorApi(403, m); // AccesoDenegadoException

export interface RespuestaDemo {
  estado: number;
  cuerpo: unknown;
}

interface Contexto {
  db: Database;
  req: HttpRequest<unknown>;
  p: string[]; // parámetros de la ruta (los grupos de la expresión regular)
  usuario: UsuarioSesion | null;
  cuerpo: Record<string, unknown>;
}

type Acceso = 'libre' | 'panel' | 'movil';
type Manejador = (c: Contexto) => unknown;

const MARGEN_METROS = 200; // Geolocalizacion.MargenGeofenceMetros
const TAMANO_PAGINA = 50;

// ---------------------------------------------------------------- rutas

const RUTAS: [string, RegExp, Acceso, Manejador][] = [
  ['POST', /^\/api\/auth\/login$/, 'libre', (c) => login(c, ['ADMIN', 'COORDINADOR'], 'El panel es solo para usuarios con rol ADMIN o COORDINADOR')],
  ['POST', /^\/api\/mobile\/auth\/login$/, 'libre', (c) => login(c, ['TECNICO'], 'Esta app es solo para usuarios con rol TECNICO')],
  ['GET', /^\/api\/version$/, 'libre', () => ({ versionMinima: 0, mensaje: null })],

  ['GET', /^\/api\/domicilios$/, 'panel', ({ db }) => filas<FilaDomicilio>(db, 'SELECT Id, Codigo, Nombre, Ciudad, Direccion, Latitud, Longitud FROM Domicilios ORDER BY Codigo').map(aDomicilio)],
  ['POST', /^\/api\/domicilios$/, 'panel', crearDomicilio],

  ['GET', /^\/api\/planes-semanales\/tecnicos$/, 'panel', ({ db }) =>
    filas<{ Id: number; Username: string; Nombre: string }>(db, "SELECT Id, Username, Nombre FROM Usuarios WHERE Rol = 'TECNICO' AND Activo = 1 ORDER BY Nombre")
      .map((u) => ({ id: u.Id, username: u.Username, nombre: u.Nombre }))],
  ['GET', /^\/api\/planes-semanales$/, 'panel', listarPlanes],
  ['POST', /^\/api\/planes-semanales$/, 'panel', crearPlan],
  ['POST', /^\/api\/planes-semanales\/rango$/, 'panel', crearRango],
  ['PUT', /^\/api\/planes-semanales\/(\d+)$/, 'panel', actualizarPlan],
  ['DELETE', /^\/api\/planes-semanales\/(\d+)$/, 'panel', eliminarPlan],

  ['GET', /^\/api\/marcaciones\/por-revisar$/, 'panel', porRevisar],
  ['GET', /^\/api\/marcaciones\/(\d+)\/foto$/, 'panel', foto],
  ['PUT', /^\/api\/marcaciones\/(\d+)\/revisar$/, 'panel', revisar],

  ['GET', /^\/api\/mobile\/plan-semanal\/hoy$/, 'movil', ({ db, usuario }) => planDe(db, usuario!.username, hoyIso(), hoyIso())],
  ['POST', /^\/api\/mobile\/marcaciones$/, 'movil', registrarMarcacion],
];

/** Atiende una petición `/api/...` como lo haría la API real. */
export async function atender(req: HttpRequest<unknown>): Promise<RespuestaDemo> {
  const db = await base();
  const ruta = req.url.split('?')[0];
  const coincide = RUTAS.map(([m, re, acceso, fn]) => ({ m, acceso, fn, p: re.exec(ruta) })).filter((r) => r.p);
  if (!coincide.length) throw noEncontrado('Ruta no encontrada');
  const r = coincide.find((x) => x.m === req.method);
  if (!r) throw new ErrorApi(405, 'Método no permitido');

  // Autorización: el token de la demo no lleva firma, pero se lee igual que el real (sub, role, exp)
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null;
  const usuario = token ? leerDatosDelToken(token) : null;
  if (r.acceso !== 'libre') {
    if (!usuario || usuario.vence < Date.now()) throw new ErrorApi(401, 'No autenticado');
    if (r.acceso === 'panel' && !['ADMIN', 'COORDINADOR'].includes(usuario.rol)) throw prohibido('No tienes permiso para esta acción');
    if (r.acceso === 'movil' && usuario.rol !== 'TECNICO') throw prohibido('No tienes permiso para esta acción');
  }

  const cuerpo = req.body && !(req.body instanceof FormData) ? (req.body as Record<string, unknown>) : {};
  const resultado = await r.fn({ db, req, p: r.p!.slice(1), usuario, cuerpo });
  if (req.method !== 'GET') await guardar(db); // la base se guarda en IndexedDB tras cada escritura
  return resultado && typeof resultado === 'object' && 'estado' in resultado && 'cuerpo' in resultado
    ? (resultado as RespuestaDemo)
    : { estado: 200, cuerpo: resultado ?? null };
}

const creado = (cuerpo: unknown): RespuestaDemo => ({ estado: 201, cuerpo });
const ahoraUtc = () => new Date().toISOString().slice(0, 19) + 'Z';
const esFecha = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const fecha = (v: unknown): string => {
  if (!esFecha(v)) throw regla('La solicitud no es válida');
  return v;
};
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// ---------------------------------------------------------------- autenticación

function login(c: Contexto, roles: string[], mensajeRol: string) {
  const username = texto(c.cuerpo['username']), password = String(c.cuerpo['password'] ?? '');
  if (!username || !password) throw regla('username y password son requeridos');
  const u = fila<{ Username: string; Clave: string; Nombre: string; Rol: string; Activo: number }>(
    c.db, 'SELECT Username, Clave, Nombre, Rol, Activo FROM Usuarios WHERE Username = ?', [username]);
  // Mismo mensaje para «no existe», «inactivo» y «clave mala» (como la API: no revela cuál fue)
  if (!u || !u.Activo || u.Clave !== password) throw new ErrorApi(401, 'Credenciales inválidas');
  if (!roles.includes(u.Rol)) throw prohibido(mensajeRol);
  return { exito: true, token: tokenDemo(u.Username, u.Nombre, u.Rol), username: u.Username, nombre: u.Nombre };
}

/** Un JWT de forma (cabecera.datos.firma) pero SIN firma real: la app solo lee los datos para adaptar la pantalla. */
function tokenDemo(sub: string, nombre: string, role: string): string {
  const b64 = (o: object) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub, nombre, role, exp: Math.floor(Date.now() / 1000) + 8 * 3600 })}.demo`;
}

// ---------------------------------------------------------------- domicilios (DomicilioServicio.cs)

interface FilaDomicilio { Id: number; Codigo: string; Nombre: string; Ciudad: string; Direccion: string; Latitud: number; Longitud: number }
const aDomicilio = (l: FilaDomicilio) => ({ id: l.Id, codigo: l.Codigo, nombre: l.Nombre, ciudad: l.Ciudad, direccion: l.Direccion, latitud: l.Latitud, longitud: l.Longitud });

function crearDomicilio({ db, cuerpo }: Contexto) {
  const codigo = texto(cuerpo['codigo']).toUpperCase(), nombre = texto(cuerpo['nombre']), ciudad = texto(cuerpo['ciudad']), direccion = texto(cuerpo['direccion']);
  const lat = Number(cuerpo['latitud']), lng = Number(cuerpo['longitud']);
  if (!codigo || codigo.length > 30) throw regla('El código es obligatorio (máximo 30 caracteres)');
  if (!nombre || nombre.length > 150) throw regla('El nombre es obligatorio (máximo 150 caracteres)');
  if (!ciudad || ciudad.length > 80) throw regla('La ciudad es obligatoria (máximo 80 caracteres)');
  if (direccion.length > 250) throw regla('La dirección no puede pasar de 250 caracteres');
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) throw regla('Las coordenadas no son válidas');
  if (lat === 0 && lng === 0) throw regla('Las coordenadas (0, 0) no son una ubicación real');
  if (fila(db, 'SELECT 1 FROM Domicilios WHERE Codigo = ?', [codigo])) throw conflicto(`Ya existe un domicilio con el código ${codigo}`);
  const id = ejecutar(db, 'INSERT INTO Domicilios (Codigo, Nombre, Ciudad, Direccion, Latitud, Longitud) VALUES (?, ?, ?, ?, ?, ?)', [codigo, nombre, ciudad, direccion, lat, lng]);
  return creado(aDomicilio({ Id: id, Codigo: codigo, Nombre: nombre, Ciudad: ciudad, Direccion: direccion, Latitud: lat, Longitud: lng }));
}

// ---------------------------------------------------------------- planes (PlanAdminServicio.cs + usp_PlanesAdmin)

const SELECT_PLAN_ADMIN = `
  SELECT p.Id AS PlanId, p.Tecnico, COALESCE(u.Nombre, p.Tecnico) AS TecnicoNombre,
         l.Id AS DomicilioId, l.Codigo AS DomicilioCodigo, l.Nombre AS DomicilioNombre, p.FechaPlaneada, p.Estado, p.SalidaPendiente,
         EXISTS (SELECT 1 FROM Marcaciones m WHERE m.PlanId = p.Id) AS TieneMarcaciones
  FROM PlanesSemanales p
  JOIN Domicilios l ON l.Id = p.DomicilioId
  LEFT JOIN Usuarios u ON u.Username = p.Tecnico`;

interface FilaPlanAdmin { PlanId: number; Tecnico: string; TecnicoNombre: string; DomicilioId: number; DomicilioCodigo: string; DomicilioNombre: string; FechaPlaneada: string; Estado: string; SalidaPendiente: number; TieneMarcaciones: number }
const aPlanAdmin = (p: FilaPlanAdmin) => ({
  planId: p.PlanId, tecnico: p.Tecnico, tecnicoNombre: p.TecnicoNombre, domicilioId: p.DomicilioId, domicilioCodigo: p.DomicilioCodigo,
  domicilioNombre: p.DomicilioNombre, fechaPlaneada: p.FechaPlaneada, estado: p.Estado, salidaPendiente: !!p.SalidaPendiente, tieneMarcaciones: !!p.TieneMarcaciones,
});
const planAdmin = (db: Database, id: number) => aPlanAdmin(fila<FilaPlanAdmin>(db, `${SELECT_PLAN_ADMIN} WHERE p.Id = ?`, [id])!);

function listarPlanes({ db, req }: Contexto) {
  const q = req.params, hoy = hoyIso();
  const desde = q.get('desde') ? fecha(q.get('desde')) : sumarDias(hoy, -7);
  const hasta = q.get('hasta') ? fecha(q.get('hasta')) : sumarDias(hoy, 14);
  if (hasta < desde) throw regla('La fecha fin no puede ser anterior a la fecha inicio');
  const pagina = Math.max(1, Number(q.get('pagina')) || 1);
  const total = Number(fila<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM PlanesSemanales WHERE FechaPlaneada BETWEEN ? AND ?', [desde, hasta])!.n);
  const items = filas<FilaPlanAdmin>(db, `${SELECT_PLAN_ADMIN} WHERE p.FechaPlaneada BETWEEN ? AND ? ORDER BY p.FechaPlaneada, l.Nombre, p.Id LIMIT ? OFFSET ?`,
    [desde, hasta, TAMANO_PAGINA, (pagina - 1) * TAMANO_PAGINA]).map(aPlanAdmin);
  return { items, pagina, totalPaginas: Math.ceil(total / TAMANO_PAGINA), totalRegistros: total };
}

/** El técnico tiene que existir, estar activo y ser realmente técnico. */
function tecnico(db: Database, username: unknown): { Username: string; Nombre: string } {
  const u = texto(username);
  if (!u) throw regla('El técnico es obligatorio');
  const fila_ = fila<{ Username: string; Nombre: string }>(db, "SELECT Username, Nombre FROM Usuarios WHERE Username = ? AND Activo = 1 AND Rol = 'TECNICO'", [u]);
  if (!fila_) throw regla('El técnico no existe o no está activo');
  return fila_;
}
function domicilio(db: Database, id: unknown): FilaDomicilio {
  const l = fila<FilaDomicilio>(db, 'SELECT * FROM Domicilios WHERE Id = ?', [Number(id) || 0]);
  if (!l) throw noEncontrado('Domicilio no encontrado');
  return l;
}
const nombreDe = (db: Database, username: string) => fila<{ Nombre: string }>(db, 'SELECT Nombre FROM Usuarios WHERE Username = ?', [username])?.Nombre ?? username;
const conflictoDeDia = (db: Database, dia: string, username: string) =>
  conflicto(`Este punto ya fue asignado para el ${dia} (técnico: ${nombreDe(db, username)})`);
const tieneMarcaciones = (db: Database, planId: number) => !!fila(db, 'SELECT 1 FROM Marcaciones WHERE PlanId = ?', [planId]);

function crearPlan({ db, cuerpo, usuario }: Contexto) {
  const m = tecnico(db, cuerpo['tecnico']);
  const l = domicilio(db, cuerpo['domicilioId']);
  const dia = fecha(cuerpo['fechaPlaneada']);
  const choque = fila<{ Tecnico: string }>(db, 'SELECT Tecnico FROM PlanesSemanales WHERE DomicilioId = ? AND FechaPlaneada = ?', [l.Id, dia]);
  if (choque) throw conflictoDeDia(db, dia, choque.Tecnico);
  try {
    const id = ejecutar(db, 'INSERT INTO PlanesSemanales (Tecnico, DomicilioId, FechaPlaneada, CreadoPor) VALUES (?, ?, ?, ?)', [m.Username, l.Id, dia, usuario!.username]);
    return creado(planAdmin(db, id));
  } catch (e) {
    // Defensa en profundidad: si igual chocara, lo frena el UNIQUE de la base (como el índice de SQL Server)
    if (String(e).includes('UNIQUE')) throw conflicto(`Este punto ya fue asignado para el ${dia}`);
    throw e;
  }
}

/** Patrón «vista previa y confirmar» (CrearRangoAsync): con confirmar = false no escribe nada. */
function crearRango({ db, cuerpo, usuario }: Contexto) {
  const inicio = fecha(cuerpo['fechaInicio']), fin = fecha(cuerpo['fechaFin']);
  if (fin < inicio) throw regla('La fecha fin no puede ser anterior a la fecha inicio.');
  const dias: string[] = [];
  for (let d = inicio; d <= fin; d = sumarDias(d, 1)) {
    dias.push(d);
    if (dias.length > 366) throw regla('El rango no puede pasar de 366 días.');
  }
  const m = tecnico(db, cuerpo['tecnico']);
  const l = domicilio(db, cuerpo['domicilioId']);
  const ocupados = new Map(filas<{ FechaPlaneada: string; Tecnico: string }>(db,
    'SELECT FechaPlaneada, Tecnico FROM PlanesSemanales WHERE DomicilioId = ? AND FechaPlaneada BETWEEN ? AND ?', [l.Id, inicio, fin]).map((p) => [p.FechaPlaneada, p.Tecnico]));
  const libres = dias.filter((d) => !ocupados.has(d));
  const fechasConflicto = dias.filter((d) => ocupados.has(d)).map((d) => ({ fecha: d, tecnico: nombreDe(db, ocupados.get(d)!) }));
  if (!cuerpo['confirmar']) return { fechasACrear: libres, fechasConflicto, creados: 0 };
  enTransaccion(db, () => {
    for (const d of libres) ejecutar(db, 'INSERT INTO PlanesSemanales (Tecnico, DomicilioId, FechaPlaneada, CreadoPor) VALUES (?, ?, ?, ?)', [m.Username, l.Id, d, usuario!.username]);
  });
  return { fechasACrear: libres, fechasConflicto, creados: libres.length };
}

function actualizarPlan({ db, p, cuerpo }: Contexto) {
  const id = Number(p[0]);
  const plan = fila<{ Id: number; Tecnico: string; DomicilioId: number; FechaPlaneada: string }>(db, 'SELECT Id, Tecnico, DomicilioId, FechaPlaneada FROM PlanesSemanales WHERE Id = ?', [id]);
  if (!plan) throw noEncontrado('Plan no encontrado');
  if (tieneMarcaciones(db, id)) throw conflicto('No se puede editar: esta ruta ya tiene una marcación registrada');
  const m = tecnico(db, cuerpo['tecnico'] ?? plan.Tecnico);
  const l = domicilio(db, cuerpo['domicilioId'] ?? plan.DomicilioId);
  const dia = cuerpo['fechaPlaneada'] != null ? fecha(cuerpo['fechaPlaneada']) : plan.FechaPlaneada;
  if (l.Id !== plan.DomicilioId || dia !== plan.FechaPlaneada) {
    const choque = fila<{ Tecnico: string }>(db, 'SELECT Tecnico FROM PlanesSemanales WHERE DomicilioId = ? AND FechaPlaneada = ? AND Id <> ?', [l.Id, dia, id]);
    if (choque) throw conflictoDeDia(db, dia, choque.Tecnico);
  }
  ejecutar(db, 'UPDATE PlanesSemanales SET Tecnico = ?, DomicilioId = ?, FechaPlaneada = ? WHERE Id = ?', [m.Username, l.Id, dia, id]);
  return planAdmin(db, id);
}

function eliminarPlan({ db, p }: Contexto) {
  const id = Number(p[0]);
  if (!fila(db, 'SELECT 1 FROM PlanesSemanales WHERE Id = ?', [id])) throw noEncontrado('Plan no encontrado');
  if (tieneMarcaciones(db, id)) throw conflicto('No se puede eliminar: esta ruta ya tiene una marcación registrada');
  ejecutar(db, 'DELETE FROM PlanesSemanales WHERE Id = ?', [id]);
  return { estado: 204, cuerpo: null };
}

// ---------------------------------------------------------------- bandeja de revisión (MarcacionAdminServicio.cs)

function porRevisar({ db, req }: Contexto) {
  const pagina = Math.max(1, Number(req.params.get('pagina')) || 1);
  const total = Number(fila<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM Marcaciones WHERE RequiereRevision = 1 AND Revision IS NULL')!.n);
  const items = filas<Record<string, SqlValue>>(db, `
    SELECT m.Id, m.PlanId, m.Tipo, m.Tecnico, COALESCE(u.Nombre, m.Tecnico) AS TecnicoNombre, m.DomicilioId, l.Nombre AS DomicilioNombre,
           m.DistanciaMetros, m.Validada, m.Justificacion, m.Foto IS NOT NULL AS TieneFoto, m.CreadoEn, m.CapturadoEn, m.RelojSospechoso,
           m.Revision, m.RevisadoPor
    FROM Marcaciones m JOIN Domicilios l ON l.Id = m.DomicilioId LEFT JOIN Usuarios u ON u.Username = m.Tecnico
    WHERE m.RequiereRevision = 1 AND m.Revision IS NULL
    ORDER BY m.CreadoEn DESC, m.Id DESC LIMIT ? OFFSET ?`, [TAMANO_PAGINA, (pagina - 1) * TAMANO_PAGINA]).map((m) => ({
    id: m['Id'], planId: m['PlanId'], tipo: m['Tipo'], tecnico: m['Tecnico'], tecnicoNombre: m['TecnicoNombre'],
    domicilioId: m['DomicilioId'], domicilioNombre: m['DomicilioNombre'], distanciaMetros: m['DistanciaMetros'], validada: !!m['Validada'],
    justificacion: m['Justificacion'], tieneFoto: !!m['TieneFoto'], creadoEn: m['CreadoEn'],
    capturadoEn: m['CapturadoEn'] !== m['CreadoEn'] ? m['CapturadoEn'] : null, relojSospechoso: !!m['RelojSospechoso'],
    revision: m['Revision'], revisadoPor: m['RevisadoPor'],
  }));
  return { items, pagina, totalPaginas: Math.ceil(total / TAMANO_PAGINA), totalRegistros: total };
}

function foto({ db, p }: Contexto) {
  const m = fila<{ Foto: Uint8Array | null; FotoTipo: string | null }>(db, 'SELECT Foto, FotoTipo FROM Marcaciones WHERE Id = ?', [Number(p[0])]);
  if (!m) throw noEncontrado('Marcación no encontrada');
  if (!m.Foto) throw noEncontrado('La marcación no tiene foto');
  return new Blob([m.Foto as BlobPart], { type: m.FotoTipo ?? 'image/jpeg' });
}

function revisar({ db, p, cuerpo, usuario }: Contexto) {
  const decision = texto(cuerpo['resultado']).toUpperCase();
  if (decision !== 'OK' && decision !== 'SOSPECHOSA') throw regla('El resultado debe ser OK o SOSPECHOSA');
  const id = Number(p[0]);
  const m = fila<{ RequiereRevision: number; Revision: string | null; PlanId: number | null }>(db, 'SELECT RequiereRevision, Revision, PlanId FROM Marcaciones WHERE Id = ?', [id]);
  if (!m) throw noEncontrado('Marcación no encontrada');
  if (!m.RequiereRevision) throw regla('Solo se revisan las marcaciones fuera de rango o con la hora del teléfono sospechosa');
  if (m.Revision) throw conflicto('Esta marcación ya fue revisada');
  let estadoDelPlan: string | null = null;
  enTransaccion(db, () => {
    ejecutar(db, 'UPDATE Marcaciones SET Revision = ?, RevisadoPor = ? WHERE Id = ?', [decision, usuario!.username, id]);
    if (m.PlanId && fila(db, 'SELECT 1 FROM PlanesSemanales WHERE Id = ?', [m.PlanId])) {
      estadoDelPlan = decision === 'OK' ? 'REALIZADA' : 'NO_REALIZADA'; // CerrarComoRealizada / MarcarNoRealizada
      ejecutar(db, 'UPDATE PlanesSemanales SET Estado = ?, SalidaPendiente = 0 WHERE Id = ?', [estadoDelPlan, m.PlanId]);
    }
  });
  return { marcacionId: id, revision: decision, estadoDelPlan };
}

// ---------------------------------------------------------------- app del técnico (PlanServicio.cs + MarcacionServicio.cs)

function planDe(db: Database, username: string, desde: string, hasta: string) {
  return filas<Record<string, SqlValue>>(db, `
    SELECT p.Id AS PlanId, p.Estado, p.SalidaPendiente, p.FechaPlaneada, l.Id AS DomicilioId, l.Codigo, l.Nombre, l.Ciudad, l.Direccion, l.Latitud, l.Longitud
    FROM PlanesSemanales p JOIN Domicilios l ON l.Id = p.DomicilioId
    WHERE p.Tecnico = ? AND p.FechaPlaneada BETWEEN ? AND ?
    ORDER BY p.FechaPlaneada, l.Nombre`, [username, desde, hasta]).map((p) => ({
    planId: p['PlanId'], estado: p['Estado'], salidaPendiente: !!p['SalidaPendiente'], fechaPlaneada: p['FechaPlaneada'], domicilioId: p['DomicilioId'],
    codigo: p['Codigo'], nombre: p['Nombre'], ciudad: p['Ciudad'], direccion: p['Direccion'], latitud: p['Latitud'], longitud: p['Longitud'],
  }));
}

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

/** ¿Los primeros bytes son de verdad una imagen del tipo que dice? (FirmaDeImagen.cs) */
function firmaCoincide(b: Uint8Array, tipo: string): boolean {
  const empieza = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (tipo === 'image/jpeg') return empieza(0xff, 0xd8, 0xff);
  if (tipo === 'image/png') return empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  return empieza(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50; // RIFF....WEBP
}

/** Hora del teléfono no creíble: más de 5 min en el futuro o más de 72 h de antigüedad (RelojDelDispositivo.cs). */
function relojSospechoso(capturadoEn: string | null, ahora: number): boolean {
  if (!capturadoEn) return false;
  const t = Date.parse(capturadoEn);
  return t > ahora + 5 * 60_000 || ahora - t > 72 * 3600_000;
}

interface FilaMarcacion { Tipo: string; Validada: number; DistanciaMetros: number; RelojSospechoso: number }
const duplicada = (m: FilaMarcacion) => ({
  exito: true, tipo: m.Tipo, validada: !!m.Validada, distanciaMetros: m.DistanciaMetros,
  mensaje: 'Marcación ya recibida anteriormente', relojSospechoso: !!m.RelojSospechoso, duplicada: true,
});

async function registrarMarcacion({ db, req, usuario }: Contexto) {
  const f = req.body as FormData, tec = usuario!.username;
  const valor = (k: string) => (typeof f.get(k) === 'string' ? (f.get(k) as string) : null);

  // Idempotencia: si ese clienteId ya llegó, se responde igual que la primera vez y no se guarda otra
  const clienteId = valor('clienteId');
  if (clienteId) {
    const previa = fila<FilaMarcacion>(db, 'SELECT Tipo, Validada, DistanciaMetros, RelojSospechoso FROM Marcaciones WHERE Tecnico = ? AND ClienteId = ?', [tec, clienteId]);
    if (previa) return duplicada(previa);
  }

  const tipo = (valor('tipo') ?? 'ENTRADA').toUpperCase();
  if (tipo !== 'ENTRADA' && tipo !== 'SALIDA') throw regla('El tipo debe ser ENTRADA o SALIDA');
  const lat = Number(valor('latitud')), lng = Number(valor('longitud'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) throw regla('Las coordenadas no son válidas');

  const archivo = f.get('foto');
  if (!(archivo instanceof Blob)) throw regla('La foto es obligatoria');
  const tipoFoto = archivo.type || 'image/jpeg';
  if (!TIPOS_FOTO.includes(tipoFoto)) throw regla('La foto debe ser JPEG, PNG o WebP');
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (!firmaCoincide(bytes, tipoFoto)) throw regla('El archivo no es una imagen válida');

  const l = domicilio(db, valor('domicilioId'));
  const planId = valor('planId') ? Number(valor('planId')) : null;
  if (planId !== null) {
    const plan = fila<{ Tecnico: string; DomicilioId: number }>(db, 'SELECT Tecnico, DomicilioId FROM PlanesSemanales WHERE Id = ?', [planId]);
    if (!plan) throw noEncontrado('Plan no encontrado');
    if (plan.Tecnico !== tec) throw prohibido('Ese plan no te pertenece');
    if (plan.DomicilioId !== l.Id) throw regla('El plan no corresponde a ese domicilio');
  }

  // La distancia la calcula el «servidor»: el teléfono solo envía sus coordenadas
  const distancia = Math.round(distanciaMetros(lat, lng, l.Latitud, l.Longitud) * 10) / 10;
  const validada = distancia <= MARGEN_METROS;
  const ahora = Date.now(), capturadoEn = valor('capturadoEn');
  const sospechoso = relojSospechoso(capturadoEn, ahora);
  const justificacion = validada ? null : valor('justificacion')?.trim() || null;

  try {
    enTransaccion(db, () => {
      ejecutar(db, `INSERT INTO Marcaciones (PlanId, Tipo, Tecnico, DomicilioId, LatitudReal, LongitudReal, DistanciaMetros, Validada, Justificacion,
                      Foto, FotoTipo, CreadoEn, ClienteId, CapturadoEn, RelojSospechoso) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [planId, tipo, tec, l.Id, lat, lng, distancia, validada ? 1 : 0, justificacion, bytes, tipoFoto, ahoraUtc(), clienteId, capturadoEn ? new Date(capturadoEn).toISOString().slice(0, 19) + 'Z' : null, sospechoso ? 1 : 0]);
      if (planId !== null) {
        // PlanSemanal.AplicarMarcacion: solo avanza si TODO es creíble (dentro del margen y con hora creíble)
        const creible = validada && !sospechoso, salida = tipo === 'SALIDA';
        const estado = !creible ? 'POR_REVISAR' : salida ? 'REALIZADA' : 'EN_CURSO';
        ejecutar(db, 'UPDATE PlanesSemanales SET Estado = ?, SalidaPendiente = ? WHERE Id = ?', [estado, salida ? 0 : 1, planId]);
      }
    });
  } catch (e) {
    if (clienteId && String(e).includes('UNIQUE')) {
      const ganadora = fila<FilaMarcacion>(db, 'SELECT Tipo, Validada, DistanciaMetros, RelojSospechoso FROM Marcaciones WHERE Tecnico = ? AND ClienteId = ?', [tec, clienteId]);
      if (ganadora) return duplicada(ganadora);
    }
    throw e;
  }

  const accion = tipo === 'SALIDA' ? 'Salida' : 'Entrada';
  let mensaje = validada
    ? `${accion} registrada correctamente`
    : `Estás a ${distancia.toLocaleString('es-EC', { maximumFractionDigits: 1 })}m del punto (máximo permitido: ${MARGEN_METROS}m)`;
  if (sospechoso) mensaje += validada ? '. Quedó pendiente de revisión: la hora de tu teléfono no coincide con la del servidor' : '. Además se revisará la hora de tu teléfono';
  return { exito: true, tipo, validada, distanciaMetros: distancia, mensaje, relojSospechoso: sospechoso, duplicada: false };
}
