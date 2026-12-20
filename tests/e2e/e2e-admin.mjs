// Pruebas de punta a punta del panel de administración contra la API REAL (SQL Server).
const BASE = 'http://localhost:5080'
// Cada ejecución usa un año distinto para no chocar con los planes que dejaron las ejecuciones anteriores (la base de desarrollo no se limpia).
const ANIO = 2100 + (Math.floor(Date.now() / 60000) % 6000)
const resultados = []
let fallos = 0
function ok(nombre, condicion, detalle = '') {
  resultados.push({ nombre, ok: !!condicion, detalle })
  if (!condicion) fallos += 1
}
async function http(metodo, ruta, { token, json, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  const r = await fetch(BASE + ruta, { method: metodo, headers, body })
  const tipo = r.headers.get('content-type') || ''
  const datos = tipo.includes('json') ? await r.json().catch(() => null) : await r.arrayBuffer().catch(() => null)
  return { estado: r.status, datos, tipo }
}
const login = async (ruta, username, password) => (await http('POST', ruta, { json: { username, password } }))

// ---------- A. Seguridad por rol ----------
const coordinador = await login('/api/auth/login', 'coordinador', 'coordinador1234')
ok('A1 login del panel con coordinador -> 200 y token', coordinador.estado === 200 && coordinador.datos?.token)
const TA = coordinador.datos?.token
const admin = await login('/api/auth/login', 'admin', 'admin1234')
ok('A2 login del panel con admin -> 200', admin.estado === 200)
ok('A3 tecnico en el login del panel -> 403', (await login('/api/auth/login', 'tecnico_test', 'test1234')).estado === 403)
ok('A4 clave mala en el panel -> 401', (await login('/api/auth/login', 'coordinador', 'mala')).estado === 401)
const movil = await login('/api/mobile/auth/login', 'tecnico_test', 'test1234')
const TM = movil.datos?.token
ok('A5 login móvil con técnico -> 200', movil.estado === 200 && TM)
ok('A6 coordinador en el login móvil -> 403', (await login('/api/mobile/auth/login', 'coordinador', 'coordinador1234')).estado === 403)
ok('A7 sin token en /api/domicilios -> 401', (await http('GET', '/api/domicilios')).estado === 401)
ok('A8 token de técnico en /api/domicilios -> 403', (await http('GET', '/api/domicilios', { token: TM })).estado === 403)
ok('A9 token de técnico en /api/planes-semanales -> 403', (await http('GET', '/api/planes-semanales', { token: TM })).estado === 403)
ok('A10 token de coordinador en la app móvil -> 403', (await http('GET', '/api/mobile/plan-semanal/hoy', { token: TA })).estado === 403)
ok('A11 token falso -> 401', (await http('GET', '/api/domicilios', { token: 'abc.def.ghi' })).estado === 401)

// ---------- B. Domicilios ----------
const lista = await http('GET', '/api/domicilios', { token: TA })
ok('B1 listar domicilios -> 200 con datos', lista.estado === 200 && lista.datos.length >= 4, `n=${lista.datos?.length}`)
const sufijo = Date.now().toString(36).toUpperCase()
const crear = (extra = {}) => http('POST', '/api/domicilios', { token: TA, json: { codigo: `e2e-${sufijo}`, nombre: 'Domicilio E2E', ciudad: 'GUAYAQUIL', direccion: 'Calle 1', latitud: -2.17, longitud: -79.9, ...extra } })
const l1 = await crear()
ok('B2 crear domicilio -> 201, código en mayúsculas', l1.estado === 201 && l1.datos.codigo === `E2E-${sufijo}`, JSON.stringify(l1.datos))
ok('B3 código repetido (otra capitalización) -> 409', (await crear({ codigo: `E2E-${sufijo.toLowerCase()}` })).estado === 409)
ok('B4 latitud 95 -> 400', (await crear({ codigo: 'X1', latitud: 95 })).estado === 400)
ok('B5 coordenadas (0,0) -> 400', (await crear({ codigo: 'X2', latitud: 0, longitud: 0 })).estado === 400)
ok('B6 sin nombre -> 400', (await crear({ codigo: 'X3', nombre: ' ' })).estado === 400)
const l2 = await http('POST', '/api/domicilios', { token: TA, json: { codigo: `e2e2-${sufijo}`, nombre: 'Domicilio E2E 2', ciudad: 'GUAYAQUIL', direccion: '', latitud: -2.2, longitud: -79.95 } })
ok('B7 segundo domicilio (dirección vacía permitida) -> 201', l2.estado === 201)
const L1 = l1.datos.id, L2 = l2.datos.id

// ---------- C. Tecnicos ----------
const tecnicos = await http('GET', '/api/planes-semanales/tecnicos', { token: TA })
ok('C1 tecnicos activos incluyen a tecnico_test y no a coordinador', tecnicos.estado === 200 && tecnicos.datos.some((m) => m.username === 'tecnico_test') && !tecnicos.datos.some((m) => m.username === 'coordinador'))

// ---------- D. Crear un plan ----------
const plan = (tecnico, domicilioId, fecha) => http('POST', '/api/planes-semanales', { token: TA, json: { tecnico, domicilioId, fechaPlaneada: fecha } })
const p1 = await plan('tecnico_test', L1, `${ANIO}-03-01`)
ok('D1 crear plan -> 201 PENDIENTE', p1.estado === 201 && p1.datos.estado === 'PENDIENTE' && p1.datos.fechaPlaneada === `${ANIO}-03-01`, JSON.stringify(p1.datos))
const dup = await plan('tecnico_test', L1, `${ANIO}-03-01`)
ok('D2 mismo punto y día -> 409 con el nombre de quien lo tiene', dup.estado === 409 && /Tecnico Prueba/.test(dup.datos?.mensaje || ''), dup.datos?.mensaje)
ok('D3 asignar a un coordinador -> 400', (await plan('coordinador', L1, `${ANIO}-03-02`)).estado === 400)
ok('D4 domicilio inexistente -> 404', (await plan('tecnico_test', 99999999, `${ANIO}-03-02`)).estado === 404)
ok('D5 fecha mal escrita -> 400', (await http('POST', '/api/planes-semanales', { token: TA, json: { tecnico: 'tecnico_test', domicilioId: L1, fechaPlaneada: 'mañana' } })).estado === 400)

// ---------- E. Rango: vista previa y confirmar ----------
const rango = (confirmar, ini = `${ANIO}-03-01`, fin = `${ANIO}-03-05`, domicilioId = L1) =>
  http('POST', '/api/planes-semanales/rango', { token: TA, json: { tecnico: 'tecnico_test', domicilioId, fechaInicio: ini, fechaFin: fin, confirmar } })
const prev = await rango(false)
ok('E1 vista previa: 4 días a crear y 1 conflicto, Creados = 0', prev.estado === 200 && prev.datos.fechasACrear.length === 4 && prev.datos.fechasConflicto.length === 1 && prev.datos.creados === 0, JSON.stringify(prev.datos))
const antes = await http('GET', `/api/planes-semanales?desde=${ANIO}-03-01&hasta=${ANIO}-03-05`, { token: TA })
ok('E2 la vista previa NO escribió nada (sigue 1 fila)', antes.datos.totalRegistros === 1, `total=${antes.datos.totalRegistros}`)
const conf = await rango(true)
ok('E3 confirmar: crea los 4 días libres', conf.estado === 200 && conf.datos.creados === 4, JSON.stringify(conf.datos))
const despues = await http('GET', `/api/planes-semanales?desde=${ANIO}-03-01&hasta=${ANIO}-03-05`, { token: TA })
ok('E4 ahora hay 5 filas ordenadas por fecha', despues.datos.totalRegistros === 5 && despues.datos.items.map((i) => i.fechaPlaneada).join() === `${ANIO}-03-01,${ANIO}-03-02,${ANIO}-03-03,${ANIO}-03-04,${ANIO}-03-05`)
const otra = await rango(true)
ok('E5 repetir el rango: 0 creados y 5 conflictos', otra.datos.creados === 0 && otra.datos.fechasConflicto.length === 5)
ok('E6 rango con fin antes que inicio -> 400', (await rango(true, `${ANIO}-03-05`, `${ANIO}-03-01`)).estado === 400)
ok('E7 rango de más de un año -> 400', (await rango(true, `${ANIO}-01-01`, `${ANIO + 1}-03-01`)).estado === 400)

// ---------- F. Paginación (120 filas, 50 por página) ----------
const g = await rango(true, `${ANIO}-04-01`, `${ANIO}-07-29`, L2)   // 120 días
ok('F1 rango de 120 días crea 120', g.datos.creados === 120, `creados=${g.datos?.creados}`)
const pag = async (n) => (await http('GET', `/api/planes-semanales?desde=${ANIO}-04-01&hasta=${ANIO}-07-29&pagina=${n}`, { token: TA })).datos
const [pa, pb, pc] = [await pag(1), await pag(2), await pag(3)]
ok('F2 total 120 en 3 páginas', pa.totalRegistros === 120 && pa.totalPaginas === 3)
ok('F3 páginas de 50, 50 y 20', pa.items.length === 50 && pb.items.length === 50 && pc.items.length === 20, `${pa.items.length}/${pb.items.length}/${pc.items.length}`)
const todos = [...pa.items, ...pb.items, ...pc.items].map((i) => i.planId)
ok('F4 sin filas repetidas ni saltadas entre páginas', new Set(todos).size === 120)
ok('F5 la página 4 viene vacía', (await pag(4)).items.length === 0)

// ---------- G. Editar y borrar ----------
const items = despues.datos.items
const mar1 = items.find((i) => i.fechaPlaneada === `${ANIO}-03-01`), mar2 = items.find((i) => i.fechaPlaneada === `${ANIO}-03-02`)
const put = (id, json) => http('PUT', `/api/planes-semanales/${id}`, { token: TA, json })
ok('G1 mover al 5/3 (ya ocupado) -> 409', (await put(mar1.planId, { fechaPlaneada: `${ANIO}-03-05` })).estado === 409)
const mover = await put(mar1.planId, { fechaPlaneada: `${ANIO}-03-10` })
ok('G2 mover al 10/3 (libre) -> 200', mover.estado === 200 && mover.datos.fechaPlaneada === `${ANIO}-03-10`)
ok('G3 plan inexistente -> 404', (await put(99999999, { fechaPlaneada: `${ANIO}-03-11` })).estado === 404)
ok('G4 borrar -> 204', (await http('DELETE', `/api/planes-semanales/${mar1.planId}`, { token: TA })).estado === 204)
ok('G5 borrar otra vez -> 404', (await http('DELETE', `/api/planes-semanales/${mar1.planId}`, { token: TA })).estado === 404)

// ---------- H. Revisión de marcaciones con una marcación REAL ----------
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...Array.from({ length: 64 }, (_, i) => i)])], { type: 'image/jpeg' })
const marcar = (planId, latitud, longitud, justificacion) => {
  const f = new FormData()
  f.append('domicilioId', String(L1)); f.append('planId', String(planId)); f.append('tipo', 'ENTRADA')
  f.append('latitud', String(latitud)); f.append('longitud', String(longitud))
  if (justificacion) f.append('justificacion', justificacion)
  f.append('foto', jpeg(), 'foto.jpg')
  return http('POST', '/api/mobile/marcaciones', { token: TM, form: f })
}
const mar3 = items.find((i) => i.fechaPlaneada === `${ANIO}-03-03`), mar4 = items.find((i) => i.fechaPlaneada === `${ANIO}-03-04`)
const mA = await marcar(mar2.planId, -2.18, -79.9, 'tráfico')       // ~1.1 km del domicilio: fuera de rango
const mB = await marcar(mar3.planId, -2.18, -79.9, 'otra')          // fuera de rango
const mC = await marcar(mar4.planId, -2.17, -79.9)                  // dentro del margen
ok('H1 dos marcaciones fuera de rango y una válida', mA.datos?.validada === false && mB.datos?.validada === false && mC.datos?.validada === true, JSON.stringify([mA.datos?.validada, mB.datos?.validada, mC.datos?.validada]))
const bandeja = (await http('GET', '/api/marcaciones/por-revisar', { token: TA })).datos
const mias = bandeja.items.filter((m) => m.domicilioId === L1)
ok('H2 la bandeja muestra las 2 fuera de rango y NO la válida', mias.length === 2 && mias.every((m) => m.validada === false && m.revision === null && m.tieneFoto), `n=${mias.length}`)
ok('H3 la bandeja trae nombres resueltos', mias[0].tecnicoNombre === 'Técnico Prueba' && mias[0].domicilioNombre === 'Domicilio E2E')
const idA = mias.find((m) => m.planId === mar2.planId).id, idB = mias.find((m) => m.planId === mar3.planId).id
const foto = await http('GET', `/api/marcaciones/${idA}/foto`, { token: TA })
ok('H4 la foto se descarga igual que se subió (image/jpeg, 68 bytes)', foto.estado === 200 && foto.tipo.includes('image/jpeg') && foto.datos.byteLength === 68, `${foto.tipo} ${foto.datos?.byteLength}`)
ok('H5 la foto requiere sesión de panel (técnico -> 403)', (await http('GET', `/api/marcaciones/${idA}/foto`, { token: TM })).estado === 403)
const revisar = (id, resultado, token = TA) => http('PUT', `/api/marcaciones/${id}/revisar`, { token, json: { resultado } })
ok('H6 técnico no puede revisar -> 403', (await revisar(idA, 'OK', TM)).estado === 403)
const rOk = await revisar(idA, 'OK')
ok('H7 aprobar (OK) -> la visita queda REALIZADA', rOk.estado === 200 && rOk.datos.estadoDelPlan === 'REALIZADA', JSON.stringify(rOk.datos))
const rMal = await revisar(idB, 'SOSPECHOSA')
ok('H8 rechazar (SOSPECHOSA) -> la visita queda NO_REALIZADA', rMal.estado === 200 && rMal.datos.estadoDelPlan === 'NO_REALIZADA')
ok('H9 revisar de nuevo -> 409', (await revisar(idA, 'SOSPECHOSA')).estado === 409)
ok('H10 resultado inválido -> 400', (await revisar(idB, 'TAL VEZ')).estado === 400)
const valida = (await http('GET', '/api/mobile/marcaciones', { token: TM })).datos.find((m) => m.planId === mar4.planId)
ok('H11 revisar una marcación válida -> 400', (await revisar(valida.id, 'OK')).estado === 400)
ok('H12 revisar una inexistente -> 404', (await revisar(99999999, 'OK')).estado === 404)
const bandeja2 = (await http('GET', '/api/marcaciones/por-revisar', { token: TA })).datos
ok('H13 las ya revisadas salieron de la bandeja', !bandeja2.items.some((m) => m.id === idA || m.id === idB))
const planes5 = (await http('GET', `/api/planes-semanales?desde=${ANIO}-03-01&hasta=${ANIO}-03-05`, { token: TA })).datos.items
const estados = Object.fromEntries(planes5.map((p) => [p.fechaPlaneada, p.estado]))
ok('H14 la lista de planes refleja REALIZADA / NO_REALIZADA / EN_CURSO', estados[`${ANIO}-03-02`] === 'REALIZADA' && estados[`${ANIO}-03-03`] === 'NO_REALIZADA' && estados[`${ANIO}-03-04`] === 'EN_CURSO', JSON.stringify(estados))
ok('H15 un plan con marcación no se edita (409) ni se borra (409)', (await put(mar2.planId, { fechaPlaneada: `${ANIO}-03-20` })).estado === 409 && (await http('DELETE', `/api/planes-semanales/${mar2.planId}`, { token: TA })).estado === 409)
ok('H16 tieneMarcaciones = true en la lista', planes5.find((p) => p.planId === mar2.planId).tieneMarcaciones === true)
// una marcación sin foto registrada -> 404
const sinFoto = (await http('GET', '/api/mobile/marcaciones', { token: TM })).datos
ok('H17 foto de una marcación inexistente -> 404', (await http('GET', '/api/marcaciones/99999999/foto', { token: TA })).estado === 404)

// ---------- I. Concurrencia: 10 peticiones simultáneas por el MISMO punto y día ----------
const L3 = (await http('POST', '/api/domicilios', { token: TA, json: { codigo: `e2e3-${sufijo}`, nombre: 'Domicilio E2E 3', ciudad: 'GYE', direccion: 'x', latitud: -2.3, longitud: -79.8 } })).datos.id
const carrera = await Promise.all(Array.from({ length: 10 }, () => plan('tecnico_test', L3, `${ANIO}-09-09`)))
const codigos = carrera.map((r) => r.estado)
ok('I1 concurrencia: exactamente un 201, nueve 409 y ningún 500', codigos.filter((c) => c === 201).length === 1 && codigos.filter((c) => c === 409).length === 9 && !codigos.includes(500), codigos.join(','))
const final = (await http('GET', `/api/planes-semanales?desde=${ANIO}-09-09&hasta=${ANIO}-09-09`, { token: TA })).datos
ok('I2 en la base quedó una sola fila', final.items.filter((i) => i.domicilioId === L3).length === 1)

// ---------- J. Marcaciones SIN conexión: reintentos y hora del teléfono ----------
const L4 = (await http('POST', '/api/domicilios', { token: TA, json: { codigo: `e2e4-${sufijo}`, nombre: 'Domicilio E2E Sync', ciudad: 'GYE', direccion: 'x', latitud: -2.17, longitud: -79.9 } })).datos.id
const nuevoPlan = async (fecha) => (await plan('tecnico_test', L4, fecha)).datos.planId
const marcarSync = (planId, { clienteId, capturadoEn, lat = -2.17, malId } = {}) => {
  const f = new FormData()
  f.append('domicilioId', String(L4)); f.append('planId', String(planId)); f.append('tipo', 'ENTRADA')
  f.append('latitud', String(lat)); f.append('longitud', '-79.9')
  if (clienteId) f.append('clienteId', clienteId)
  if (capturadoEn) f.append('capturadoEn', capturadoEn)
  f.append('foto', jpeg(), 'foto.jpg')
  return http('POST', '/api/mobile/marcaciones', { token: TM, form: f })
}
const delPlan = async (planId) => (await http('GET', '/api/mobile/marcaciones', { token: TM })).datos.filter((m) => m.planId === planId)
const estadoDe = async (planId) => (await http('GET', `/api/planes-semanales?desde=${ANIO}-10-01&hasta=${ANIO}-10-31`, { token: TA })).datos.items.find((p) => p.planId === planId)?.estado
const haceHoras = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const uuid = () => crypto.randomUUID()

// J1: el mismo identificador dos veces -> la segunda no duplica
const pJ1 = await nuevoPlan(`${ANIO}-10-01`); const c1 = uuid()
const j1a = await marcarSync(pJ1, { clienteId: c1 }), j1b = await marcarSync(pJ1, { clienteId: c1 })
ok('J1 el primer envío guarda y el reintento responde «duplicada» sin guardar otra', j1a.estado === 200 && j1a.datos.duplicada === false && j1b.estado === 200 && j1b.datos.duplicada === true && (await delPlan(pJ1)).length === 1, JSON.stringify([j1a.datos?.duplicada, j1b.datos?.duplicada]))
// J2: carrera: 8 reintentos simultáneos del mismo identificador
const pJ2 = await nuevoPlan(`${ANIO}-10-02`); const c2 = uuid()
const carreraSync = await Promise.all(Array.from({ length: 8 }, () => marcarSync(pJ2, { clienteId: c2 })))
const codigosJ2 = carreraSync.map((r) => r.estado), nuevas = carreraSync.filter((r) => r.datos?.duplicada === false).length
ok('J2 carrera de 8 envíos del mismo identificador: todos 200, ningún 500, UNA sola marcación guardada', codigosJ2.every((s) => s === 200) && nuevas === 1 && (await delPlan(pJ2)).length === 1, `codigos=${codigosJ2.join(",")} nuevas=${nuevas} filas=${(await delPlan(pJ2)).length}`)
// J3: marcada hace 2 horas sin conexión -> creíble, conserva su hora
const pJ3 = await nuevoPlan(`${ANIO}-10-03`); const cap3 = haceHoras(2)
const j3 = await marcarSync(pJ3, { clienteId: uuid(), capturadoEn: cap3 }); const fila3 = (await delPlan(pJ3))[0]
ok('J3 marcación de hace 2 h: creíble, guarda la hora de captura y la visita queda EN_CURSO', j3.datos.relojSospechoso === false && fila3?.capturadoEn && Math.abs(new Date(fila3.capturadoEn) - new Date(cap3)) < 2000 && (await estadoDe(pJ3)) === 'EN_CURSO', JSON.stringify(fila3))
// J4: hora en el futuro, dentro del domicilio -> sospechosa y a la bandeja
const pJ4 = await nuevoPlan(`${ANIO}-10-04`); const j4 = await marcarSync(pJ4, { clienteId: uuid(), capturadoEn: new Date(Date.now() + 86400e3).toISOString() })
ok('J4 hora en el futuro: válida por distancia pero RELOJ SOSPECHOSO y la visita queda POR_REVISAR', j4.datos.validada === true && j4.datos.relojSospechoso === true && (await estadoDe(pJ4)) === 'POR_REVISAR', JSON.stringify(j4.datos))
const bandejaJ = (await http('GET', '/api/marcaciones/por-revisar?pagina=1', { token: TA })).datos.items.find((m) => m.planId === pJ4)
ok('J4b la bandeja la muestra con relojSospechoso y su hora de captura', bandejaJ?.relojSospechoso === true && bandejaJ?.validada === true && !!bandejaJ?.capturadoEn, JSON.stringify(bandejaJ))
const aprobar = await revisar(bandejaJ.id, 'OK')
ok('J4c el coordinador la aprueba y la visita queda REALIZADA', aprobar.estado === 200 && aprobar.datos.estadoDelPlan === 'REALIZADA')
// J5: hace 5 días
const pJ5 = await nuevoPlan(`${ANIO}-10-05`); const j5 = await marcarSync(pJ5, { clienteId: uuid(), capturadoEn: haceHoras(24 * 5) })
ok('J5 marcación de hace 5 días: reloj sospechoso', j5.datos.relojSospechoso === true && (await estadoDe(pJ5)) === 'POR_REVISAR')
// J6: datos mal escritos
const pJ6 = await nuevoPlan(`${ANIO}-10-06`)
ok('J6 identificador que no es un GUID -> 400', (await marcarSync(pJ6, { clienteId: 'no-es-un-guid' })).estado === 400)
ok('J7 hora de captura que no es una fecha -> 400', (await marcarSync(pJ6, { capturadoEn: 'ayer' })).estado === 400)

// ---------- resumen ----------
const ancho = Math.max(...resultados.map((r) => r.nombre.length))
for (const r of resultados) console.log(`${r.ok ? 'PASA ' : 'FALLA'}  ${r.nombre.padEnd(ancho)}${r.ok ? '' : '   -> ' + r.detalle}`)
console.log(`\n${resultados.length - fallos}/${resultados.length} escenarios correctos`)
process.exit(fallos ? 1 : 0)
