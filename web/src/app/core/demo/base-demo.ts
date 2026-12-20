// Base de datos de la DEMO: SQLite compilado a WebAssembly (sql.js) corriendo dentro del navegador.
//
// Es la misma idea que la base real (SQL Server), con el esquema de `src/SaiphField.Infrastructure/Scripts/001…004`
// traducido a SQLite: mismas tablas, mismas restricciones (UNIQUE, CHECK, FOREIGN KEY), mismos índices clave.
// Así las reglas que garantiza la base (p. ej. «un domicilio, una visita por día») las sigue garantizando la base.
//
// Diferencias con SQL Server: IDENTITY → INTEGER PRIMARY KEY AUTOINCREMENT, NVARCHAR → TEXT, BIT → INTEGER (0/1),
// DATE/DATETIME2 → TEXT ISO-8601. Los procedimientos almacenados no existen en SQLite: su consulta vive en el
// servidor de demo (servidor-demo.ts). Las fotos se guardan dentro de la base como BLOB.
//
// Persistencia: tras cada escritura la base completa se exporta (bytes) y se guarda en IndexedDB. Al volver a abrir
// la demo se recupera tal cual. Si es de otro día se vuelve a sembrar, para que siempre haya un «plan de hoy».

import type { Database, SqlJsStatic, SqlValue } from 'sql.js';
import { hoyIso, sumarDias } from '../../shared/fechas';
import { fotoDeEjemplo } from './fotos-demo';

const NOMBRE_IDB = 'saiphfield-demo';
const VERSION_ESQUEMA = 1;

const ESQUEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE Usuarios (
  Id       INTEGER PRIMARY KEY AUTOINCREMENT,
  Username TEXT    NOT NULL UNIQUE,
  Clave    TEXT    NOT NULL,              -- DEMO: en texto plano. La API real guarda un hash BCrypt.
  Nombre   TEXT    NOT NULL,
  Rol      TEXT    NOT NULL CHECK (Rol IN ('ADMIN', 'COORDINADOR', 'TECNICO')),
  Activo   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE Domicilios (
  Id        INTEGER PRIMARY KEY AUTOINCREMENT,
  Codigo    TEXT NOT NULL UNIQUE,
  Nombre    TEXT NOT NULL,
  Ciudad    TEXT NOT NULL,
  Direccion TEXT NOT NULL,
  Latitud   REAL NOT NULL CHECK (Latitud BETWEEN -90 AND 90),
  Longitud  REAL NOT NULL CHECK (Longitud BETWEEN -180 AND 180)
);

CREATE TABLE PlanesSemanales (
  Id              INTEGER PRIMARY KEY AUTOINCREMENT,
  Tecnico    TEXT    NOT NULL REFERENCES Usuarios (Username),
  DomicilioId         INTEGER NOT NULL REFERENCES Domicilios (Id),
  FechaPlaneada   TEXT    NOT NULL,
  Estado          TEXT    NOT NULL DEFAULT 'PENDIENTE'
                  CHECK (Estado IN ('PENDIENTE', 'EN_CURSO', 'REALIZADA', 'NO_REALIZADA', 'POR_REVISAR')),
  SalidaPendiente INTEGER NOT NULL DEFAULT 0,
  CreadoPor       TEXT,
  UNIQUE (DomicilioId, FechaPlaneada)        -- regla de negocio: un domicilio, una visita planeada por día
);
CREATE INDEX IX_Planes_Tecnico_Fecha ON PlanesSemanales (Tecnico, FechaPlaneada);
CREATE INDEX IX_Planes_Fecha ON PlanesSemanales (FechaPlaneada);

CREATE TABLE Marcaciones (
  Id               INTEGER PRIMARY KEY AUTOINCREMENT,
  PlanId           INTEGER REFERENCES PlanesSemanales (Id),
  Tipo             TEXT    NOT NULL CHECK (Tipo IN ('ENTRADA', 'SALIDA')),
  Tecnico     TEXT    NOT NULL REFERENCES Usuarios (Username),
  DomicilioId          INTEGER NOT NULL REFERENCES Domicilios (Id),
  LatitudReal      REAL    NOT NULL,
  LongitudReal     REAL    NOT NULL,
  DistanciaMetros  REAL    NOT NULL,
  Validada         INTEGER NOT NULL,
  Justificacion    TEXT,
  Foto             BLOB,
  FotoTipo         TEXT,
  CreadoEn         TEXT    NOT NULL,     -- UTC, ISO-8601
  Revision         TEXT    CHECK (Revision IS NULL OR Revision IN ('OK', 'SOSPECHOSA')),
  RevisadoPor      TEXT,
  ClienteId        TEXT,
  CapturadoEn      TEXT,
  RelojSospechoso  INTEGER NOT NULL DEFAULT 0,
  -- Igual que la columna calculada PERSISTED del script 004
  RequiereRevision INTEGER GENERATED ALWAYS AS (CASE WHEN Validada = 0 OR RelojSospechoso = 1 THEN 1 ELSE 0 END) STORED
);
-- Idempotencia: un mismo clienteId no se guarda dos veces para el mismo técnico (índice FILTRADO, como en SQL Server)
CREATE UNIQUE INDEX UX_Marcaciones_Tecnico_ClienteId ON Marcaciones (Tecnico, ClienteId) WHERE ClienteId IS NOT NULL;
CREATE INDEX IX_Marcaciones_PorRevisar ON Marcaciones (RequiereRevision, Revision, CreadoEn DESC);
CREATE INDEX IX_Marcaciones_Plan ON Marcaciones (PlanId);

CREATE TABLE Meta (Clave TEXT PRIMARY KEY, Valor TEXT);
`;

// ---------------------------------------------------------------- acceso a la base

let promesa: Promise<Database> | null = null;

/** La base de la demo. La primera vez descarga el .wasm de SQLite (solo entonces: carga bajo demanda). */
export function base(): Promise<Database> {
  return (promesa ??= abrir());
}

async function abrir(): Promise<Database> {
  // Import dinámico: el código de sql.js va en su propio archivo y solo se baja al usar la demo.
  const initSqlJs = (await import('sql.js')).default as unknown as (c: object) => Promise<SqlJsStatic>;
  const SQL = await initSqlJs({ locateFile: (archivo: string) => `sqljs/${archivo}` });

  const guardada = await leerIdb();
  if (guardada) {
    const db = new SQL.Database(guardada);
    const meta = filas<{ Clave: string; Valor: string }>(db, 'SELECT Clave, Valor FROM Meta');
    const valor = (k: string) => meta.find((m) => m.Clave === k)?.Valor;
    if (valor('esquema') === String(VERSION_ESQUEMA) && valor('sembrada') === hoyIso()) {
      db.run('PRAGMA foreign_keys = ON');
      return db;
    }
    db.close(); // otro día u otra versión del esquema: se arma de nuevo
  }
  const db = new SQL.Database();
  db.exec(ESQUEMA);
  await sembrar(db);
  await guardar(db);
  return db;
}

/** Filas como objetos `{ Columna: valor }`. */
export function filas<T>(db: Database, sql: string, params: SqlValue[] = []): T[] {
  const st = db.prepare(sql);
  try {
    st.bind(params);
    const lista: T[] = [];
    while (st.step()) lista.push(st.getAsObject() as unknown as T);
    return lista;
  } finally {
    st.free();
  }
}

export function fila<T>(db: Database, sql: string, params: SqlValue[] = []): T | null {
  return filas<T>(db, sql, params)[0] ?? null;
}

/** Ejecuta un INSERT/UPDATE/DELETE y devuelve el Id insertado (si lo hubo). */
export function ejecutar(db: Database, sql: string, params: SqlValue[] = []): number {
  db.run(sql, params);
  return Number(fila<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')?.id ?? 0);
}

/** Todo o nada: si algo falla dentro, no queda nada a medias (como la transacción de EF Core). */
export function enTransaccion<T>(db: Database, fn: () => T): T {
  db.run('BEGIN');
  try {
    const r = fn();
    db.run('COMMIT');
    return r;
  } catch (e) {
    db.run('ROLLBACK');
    throw e;
  }
}

// ---------------------------------------------------------------- persistencia en IndexedDB

function idb(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const pet = indexedDB.open(NOMBRE_IDB, 1);
    pet.onupgradeneeded = () => pet.result.createObjectStore('base');
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => mal(pet.error);
  });
}

async function leerIdb(): Promise<Uint8Array | null> {
  try {
    const conexion = await idb();
    return await new Promise<Uint8Array | null>((ok) => {
      const pet = conexion.transaction('base').objectStore('base').get('sqlite');
      pet.onsuccess = () => ok((pet.result as Uint8Array | undefined) ?? null);
      pet.onerror = () => ok(null);
    }).finally(() => conexion.close()); // se cierra para que «Restablecer» pueda borrar la base sin quedar bloqueado
  } catch {
    return null; // sin IndexedDB (modo privado estricto): la demo funciona igual, solo que en memoria
  }
}

/** Guarda la base completa. Se llama después de cada petición que escribe. */
export async function guardar(db?: Database): Promise<void> {
  const datos = (db ?? (await base())).export();
  try {
    const conexion = await idb();
    await new Promise<void>((ok) => {
      const tx = conexion.transaction('base', 'readwrite');
      tx.objectStore('base').put(datos, 'sqlite');
      tx.oncomplete = () => ok();
      tx.onerror = () => ok();
    }).finally(() => conexion.close());
  } catch {
    /* sin IndexedDB: queda en memoria */
  }
}

/** Borra todo lo de la demo (base SQLite y datos locales de la app) para empezar de cero. */
export async function borrarDemo(): Promise<void> {
  const borrar = (nombre: string) =>
    new Promise<void>((ok) => {
      const pet = indexedDB.deleteDatabase(nombre);
      pet.onsuccess = pet.onerror = pet.onblocked = () => ok();
    });
  await Promise.all([borrar(NOMBRE_IDB), borrar('saiphfield-local')]);
  try {
    localStorage.removeItem('saiphfield.sesion');
  } catch {
    /* ignorado */
  }
}

// ---------------------------------------------------------------- datos de ejemplo (inventados)

const USUARIOS: [string, string, string, string][] = [
  ['admin', 'admin1234', 'Administrador Demo', 'ADMIN'],
  ['coordinador', 'coordinador1234', 'Coordinador Demo', 'COORDINADOR'],
  ['tecnico_test', 'test1234', 'Técnico Prueba', 'TECNICO'],
  ['tecnico_luis', 'luis1234', 'Luis Paredes', 'TECNICO'],
  ['tecnico_ana', 'ana1234', 'Ana Ríos', 'TECNICO'],
];

// Coordenadas aproximadas de zonas de Guayaquil (las 4 primeras son las mismas de DatosDemo.cs)
const LOCALES: [string, string, string, number, number][] = [
  ['CLI-001', 'Familia Andrade · Aire acondicionado', 'Av. Principal, zona norte', -2.1553, -79.8921],
  ['CLI-002', 'Sra. Mora · Lavadora', 'Centro de la ciudad', -2.19, -79.88],
  ['CLI-003', 'Familia Cedeño · Refrigeradora', 'Zona sur', -2.22, -79.905],
  ['CLI-004', 'Sr. Vera · Calefón', 'Vía a la costa', -2.17, -79.95],
  ['CLI-005', 'Familia Torres · Internet', 'Av. Francisco de Orellana', -2.108, -79.901],
  ['CLI-006', 'Sra. Alvarado · Aire acondicionado', 'Av. Víctor Emilio Estrada', -2.1685, -79.913],
  ['CLI-007', 'Sr. Zambrano · Cocina de inducción', 'Alborada, 9.ª etapa', -2.136, -79.9],
  ['CLI-008', 'Familia Ruiz · Mantenimiento', 'Malecón, zona centro', -2.196, -79.879],
];

const ahoraIso = (desfaseMs = 0) => new Date(Date.now() + desfaseMs).toISOString().slice(0, 19) + 'Z';
const diaDeSemana = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay(); // 0 = domingo

async function sembrar(db: Database): Promise<void> {
  const hoy = hoyIso();
  const lunes = sumarDias(hoy, -((diaDeSemana(hoy) + 6) % 7));

  for (const [u, c, n, r] of USUARIOS) ejecutar(db, 'INSERT INTO Usuarios (Username, Clave, Nombre, Rol) VALUES (?, ?, ?, ?)', [u, c, n, r]);
  const ids = LOCALES.map(([cod, nom, dir, lat, lng]) =>
    ejecutar(db, 'INSERT INTO Domicilios (Codigo, Nombre, Ciudad, Direccion, Latitud, Longitud) VALUES (?, ?, ?, ?, ?, ?)', [cod, nom, 'Guayaquil', dir, lat, lng]),
  );

  const plan = (tec: string, domicilio: number, fecha: string, estado = 'PENDIENTE') =>
    ejecutar(db, 'INSERT INTO PlanesSemanales (Tecnico, DomicilioId, FechaPlaneada, Estado, CreadoPor) VALUES (?, ?, ?, ?, ?)', [tec, domicilio, fecha, estado, 'coordinador']);

  // Plan del técnico de prueba (el que entra a la app del celular): igual que DatosDemo.cs, con un punto más hoy
  const propios: [number, string, string?][] = [
    [0, hoy], [1, hoy], [4, hoy], [2, sumarDias(hoy, 1)], [3, lunes],
    [0, sumarDias(lunes, -7), 'REALIZADA'], [1, sumarDias(lunes, -6), 'POR_REVISAR'], [2, sumarDias(lunes, -5), 'NO_REALIZADA'],
  ];
  const ocupado = new Set<string>();
  for (const [i, fecha, estado] of propios) {
    if (ocupado.has(`${i}|${fecha}`)) continue;
    ocupado.add(`${i}|${fecha}`);
    plan('tecnico_test', ids[i], fecha, estado);
  }

  // Los otros dos técnicos: dos puntos por día (de lunes a sábado), desde hace 7 días hasta dentro de 14.
  // Lo pasado queda realizado (con sus marcaciones) o no realizado; tres visitas quedan «por revisar».
  const porRevisar: { planId: number; tec: string; domicilio: number; fecha: string; caso: number }[] = [];
  for (let d = -7; d <= 14; d++) {
    const fecha = sumarDias(hoy, d);
    if (diaDeSemana(fecha) === 0) continue;
    for (const [k, tec] of ['tecnico_luis', 'tecnico_ana'].entries()) {
      for (let j = 0, puestos = 0; j < LOCALES.length && puestos < 2; j++) {
        const i = (d * 3 + k * 4 + j + 64) % LOCALES.length;
        if (ocupado.has(`${i}|${fecha}`)) continue;
        ocupado.add(`${i}|${fecha}`);
        puestos++;
        let estado = 'PENDIENTE';
        if (d < 0) estado = (d * 7 + i + k) % 5 === 0 ? 'NO_REALIZADA' : 'REALIZADA';
        if (d < 0 && porRevisar.length < 3 && (d === -1 || d === -2 || d === -4) && puestos === 1) estado = 'POR_REVISAR';
        const id = plan(tec, ids[i], fecha, estado);
        const [, , , lat, lng] = LOCALES[i];
        if (estado === 'REALIZADA') {
          // entrada y salida dentro del margen (sin foto, para no inflar la base)
          for (const [tipo, h] of [['ENTRADA', 14], ['SALIDA', 15]] as const) {
            const creado = new Date(fecha + `T${h}:${String((i * 7) % 50).padStart(2, '0')}:00Z`).toISOString().slice(0, 19) + 'Z';
            ejecutar(db, `INSERT INTO Marcaciones (PlanId, Tipo, Tecnico, DomicilioId, LatitudReal, LongitudReal, DistanciaMetros, Validada, CreadoEn)
                          VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`, [id, tipo, tec, ids[i], lat + 0.0002, lng - 0.0001, 24.6, creado]);
          }
        }
        if (estado === 'POR_REVISAR') porRevisar.push({ planId: id, tec, domicilio: i, fecha, caso: porRevisar.length });
      }
    }
  }

  // Bandeja del coordinador: tres marcaciones dudosas, con su foto de ejemplo
  const CASOS = [
    { desfase: [0.0052, 0.0011], justificacion: 'El domicilio estaba cerrado; marqué desde la esquina mientras esperaba.', reloj: false },
    { desfase: [0.0003, -0.0002], justificacion: null, reloj: true },  // dentro del margen, pero con la hora del teléfono sospechosa
    { desfase: [-0.0031, 0.0047], justificacion: 'El GPS se quedó pegado en la avenida.', reloj: false },
  ];
  for (const p of porRevisar) {
    const caso = CASOS[p.caso];
    const [, nombre, , lat, lng] = LOCALES[p.domicilio];
    const latR = lat + caso.desfase[0], lngR = lng + caso.desfase[1];
    const distancia = Math.round(distanciaMetros(latR, lngR, lat, lng) * 10) / 10;
    const creado = new Date(p.fecha + 'T15:10:00Z').toISOString().slice(0, 19) + 'Z';
    const capturado = caso.reloj ? new Date(new Date(creado).getTime() + 3 * 3600_000).toISOString().slice(0, 19) + 'Z' : creado;
    const foto = await fotoDeEjemplo(nombre);
    ejecutar(db, `INSERT INTO Marcaciones (PlanId, Tipo, Tecnico, DomicilioId, LatitudReal, LongitudReal, DistanciaMetros, Validada,
                    Justificacion, Foto, FotoTipo, CreadoEn, ClienteId, CapturadoEn, RelojSospechoso)
                  VALUES (?, 'ENTRADA', ?, ?, ?, ?, ?, ?, ?, ?, 'image/jpeg', ?, ?, ?, ?)`,
      [p.planId, p.tec, ids[p.domicilio], latR, lngR, distancia, distancia <= 200 ? 1 : 0,
       distancia <= 200 ? null : caso.justificacion, new Uint8Array(await foto.arrayBuffer()), creado, crypto.randomUUID(), capturado, caso.reloj ? 1 : 0]);
  }

  ejecutar(db, "INSERT INTO Meta (Clave, Valor) VALUES ('esquema', ?), ('sembrada', ?), ('creada', ?)", [String(VERSION_ESQUEMA), hoy, ahoraIso()]);
}

/** Haversine, igual que Domain/Servicios/Geolocalizacion.cs. */
export function distanciaMetros(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}
