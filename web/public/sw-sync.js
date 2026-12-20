/* ============================================================================================
   Service worker de la app = el de Angular (ngsw-worker.js: caché y actualizaciones) + ENVÍO EN SEGUNDO PLANO.

   Background Sync: al guardar una marcación, la app le pide al navegador «avísame cuando haya internet»
   (`registration.sync.register('enviar-marcaciones')`). Cuando vuelve la conexión el navegador despierta ESTE archivo
   (aunque la app esté cerrada) y dispara el evento `sync`: aquí se leen las marcaciones PENDIENTE_ENVIO de IndexedDB y
   se envían. Es el equivalente PWA del SyncAdapter de la app Android.

   Límites que hay que conocer: solo existe en Chrome/Edge/Brave de ESCRITORIO y ANDROID (no en Safari/iPhone ni Firefox);
   el navegador decide cuándo despertar el worker y reintenta con pausas crecientes. Por eso NO es la única vía: la app
   también reenvía al abrirse, al volver la red, al volver a la pestaña, cada minuto y con el botón «Enviar ahora».
   Todas las vías son seguras juntas: cada marcación lleva su `clienteId` y el servidor ignora los duplicados.

   La base la crea Dexie (db.ts); aquí se lee con la API nativa de IndexedDB, porque un worker no usa Angular ni Dexie.
   Si cambias el esquema de db.ts, revisa este archivo.
   ============================================================================================ */
importScripts('./ngsw-worker.js');

const BASE = 'saiphfield-local';
const ETIQUETA = 'enviar-marcaciones';

self.addEventListener('sync', (evento) => {
  if (evento.tag === ETIQUETA) evento.waitUntil(enviarPendientes());
});

/** Abre la base ya existente (sin indicar versión: abre la que haya). */
function abrirBase() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(BASE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
    r.onupgradeneeded = () => {
      // La base no existía: la app nunca guardó nada. Se cancela para no crear una base vacía con otro esquema.
      r.transaction.abort();
    };
  });
}

const pedir = (peticion) =>
  new Promise((ok, mal) => {
    peticion.onsuccess = () => ok(peticion.result);
    peticion.onerror = () => mal(peticion.error);
  });

function tokenVigente(token) {
  try {
    const datos = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return datos.exp * 1000 > Date.now() + 30000;
  } catch {
    return false;
  }
}

async function enviarPendientes() {
  let db;
  try {
    db = await abrirBase();
  } catch {
    return; // nada guardado todavía
  }
  try {
    // La app deja aquí el token de la sesión abierta (y lo borra al cerrar sesión).
    const sesion = await pedir(db.transaction('meta').objectStore('meta').get('sesion'));
    const token = sesion && sesion.valor && sesion.valor.token;
    const usuario = sesion && sesion.valor && sesion.valor.usuario;
    if (!token || !usuario || !tokenVigente(token)) return; // sin sesión válida: quedan pendientes hasta que la persona vuelva a entrar

    const todas = await pedir(db.transaction('cola').objectStore('cola').getAll());
    const pendientes = todas
      .filter((m) => m.usuario === usuario && m.estado === 'PENDIENTE_ENVIO')
      .sort((a, b) => a.capturadoEn.localeCompare(b.capturadoEn)); // en orden de captura: la entrada antes que la salida

    let hayFallosDeRed = false;
    for (const m of pendientes) {
      const f = new FormData();
      f.set('domicilioId', String(m.domicilioId));
      f.set('planId', String(m.planId));
      f.set('tipo', m.tipo);
      f.set('latitud', String(m.latitud));
      f.set('longitud', String(m.longitud));
      if (m.justificacion) f.set('justificacion', m.justificacion);
      f.set('clienteId', m.clienteId);
      f.set('capturadoEn', m.capturadoEn);
      f.set('foto', m.foto, 'foto.jpg');

      let respuesta;
      try {
        respuesta = await fetch('/api/mobile/marcaciones', { method: 'POST', body: f, headers: { Authorization: 'Bearer ' + token } });
      } catch {
        hayFallosDeRed = true; // sin red: se corta; el navegador volverá a llamar a este evento
        break;
      }

      if (respuesta.ok) {
        const r = await respuesta.json();
        await actualizar(db, m.clienteId, {
          estado: 'ENVIADA',
          intentos: m.intentos + 1,
          ultimoError: null,
          via: 'segundo-plano',
          resultado: { validada: r.validada, distanciaMetros: r.distanciaMetros, mensaje: r.mensaje, relojSospechoso: !!r.relojSospechoso },
        });
      } else if ([401, 408, 429].includes(respuesta.status) || respuesta.status >= 500) {
        hayFallosDeRed = true; // no es culpa de la marcación: se reintenta más tarde (igual que en la app)
        break;
      } else {
        let mensaje = 'Error ' + respuesta.status;
        try {
          mensaje = (await respuesta.json()).mensaje || mensaje;
        } catch {
          /* cuerpo vacío */
        }
        await actualizar(db, m.clienteId, { estado: 'ERROR', intentos: m.intentos + 1, ultimoError: mensaje, via: 'segundo-plano' });
      }
    }
    // Rechazar la promesa le dice al navegador «no terminó»: reintentará el evento `sync` con pausas crecientes.
    if (hayFallosDeRed) throw new Error('Quedan marcaciones por enviar');
  } finally {
    db.close();
  }
}

/** Lee el registro actual y le aplica los cambios en una sola transacción (para no pisar lo que la app haya escrito). */
function actualizar(db, clienteId, cambios) {
  return new Promise((ok, mal) => {
    const tx = db.transaction('cola', 'readwrite');
    const almacen = tx.objectStore('cola');
    const lectura = almacen.get(clienteId);
    lectura.onsuccess = () => {
      const actual = lectura.result;
      // Si la app ya la dio por enviada mientras tanto, no se toca
      if (actual && actual.estado !== 'ENVIADA') almacen.put({ ...actual, ...cambios });
    };
    tx.oncomplete = () => ok();
    tx.onerror = () => mal(tx.error);
  });
}
