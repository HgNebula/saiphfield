// ORI en la demo de SaiphField: ofrece un tutorial (panel del coordinador y luego app del técnico)
// y después responde preguntas frecuentes. La mascota viene del proyecto ori-guia (copiada en ./ori).
// Solo entra en el build `demo` (lo carga BarraDemo); los pasos encuentran los elementos por su texto.
import { crearOri, buscaElemento, type Paso, type EntradaFaq } from './ori/ori-guia';

const ruta = () => location.hash || '#/';
const enLogin = () => ruta().startsWith('#/login') || ruta() === '#/';
const enPanel = () => ruta().startsWith('#/panel');
const enApp = () => ruta().startsWith('#/app');
const clic = (el: Element | null) => (el as HTMLElement | null)?.click();
function subir(el: Element | null, anchoMin: number): Element | null {
  let e = el;
  while (e && e.parentElement && e.getBoundingClientRect().width < anchoMin) e = e.parentElement;
  return e;
}

const tutorial: Paso[] = [
  /* 0 */ {
    cuando: enLogin,
    elemento: { texto: 'Coordinador (panel)', en: 'button' },
    texto: 'SaiphField tiene dos caras: un **panel web** para el coordinador y una **app de celular** para el técnico que visita las casas. Empecemos por el panel: entra como **coordinador**.',
    esperar: { hasta: enPanel, pista: 'Haz clic en «Coordinador (panel)».', hazlo: clic, hazloTexto: 'Entra como coordinador por mí' },
  },
  /* 1 */ { cuando: enPanel, ruta: '#/panel/asignacion', elemento: 'a[href="#/panel/asignacion"]', texto: '**Asignación de rutas**: el coordinador decide qué técnico visita qué domicilio y qué día.' },
  /* 2 */ { cuando: enPanel, ruta: '#/panel/asignacion', elemento: { texto: '+ Nueva asignación', en: 'button' }, texto: 'Con **+ Nueva asignación** se arma la ruta de un rango de días, con una vista previa antes de guardar.' },
  /* 3 */ { cuando: enPanel, ruta: '#/panel/asignacion', elemento: () => document.querySelector('button[title="Ya tiene una marcación registrada"]')?.closest('tr') ?? document.querySelector('main table tr'), texto: 'Cada fila es una visita asignada. Las que ya tienen una **marcación** no se pueden editar ni borrar: el historial no se toca. Y un domicilio solo puede tener una visita por día, aunque dos coordinadores guarden a la vez.' },
  /* 4 */ { cuando: enPanel, ruta: '#/panel/domicilios', elemento: 'a[href="#/panel/domicilios"]', texto: '**Domicilios**: las casas, con su ubicación. Esa ubicación es la que usa el servidor para validar cada marcación.' },
  /* 5 */ {
    cuando: enPanel, ruta: '#/panel/revision',
    elemento: () => buscaElemento({ texto: 'Aprobar', en: 'button' })?.parentElement ?? document.querySelector('a[href="#/panel/revision"]'),
    texto: '**Revisión de marcaciones**: lo dudoso (lejos del domicilio, o con la hora del teléfono rara) llega aquí con su foto, y el coordinador lo **aprueba o rechaza**.',
  },
  /* 6 */ {
    cuando: enPanel,
    elemento: { texto: 'Cerrar sesión', en: 'button' },
    texto: 'Ahora veamos la **app del técnico**. Cierra sesión.',
    esperar: { hasta: () => !enPanel(), pista: 'Haz clic en «Cerrar sesión».', hazlo: clic, hazloTexto: 'Ciérrala por mí' },
  },
  /* 7 */ {
    cuando: enLogin,
    elemento: { texto: 'Técnico (app)', en: 'button' },
    texto: 'Entra como **técnico**. En la vida real esto se abre en el celular: es una app que se **instala desde un link** (PWA), sin tienda de apps.',
    esperar: { hasta: enApp, pista: 'Haz clic en «Técnico (app)».', hazlo: clic, hazloTexto: 'Entra por mí' },
  },
  /* 8 */ { cuando: enApp, ruta: '#/app/hoy', elemento: 'main h1, h1', texto: '**Hoy**: el plan del día como línea de tiempo. Arriba a la derecha está el avance (visitas hechas de las del día).' },
  /* 9 */ { cuando: enApp, ruta: '#/app/hoy', elemento: () => subir(buscaElemento({ texto: 'Ir ahora', en: 'button' }), 400), texto: 'La **siguiente parada**. «Ir ahora» abre el mapa con la ruta por calles; «Marcar entrada» registra la llegada.' },
  /* 10 */ { cuando: enApp, ruta: '#/app/hoy', elemento: { texto: 'Marcar entrada', en: 'button' }, texto: 'Al marcar se toman **foto y GPS**. El teléfono solo envía las coordenadas: **el servidor** calcula la distancia y decide (margen de 200 m), así no se puede falsear. En la demo la foto se genera sola, para que funcione sin cámara.' },
  /* 11 */ { cuando: enApp, elemento: 'a[href="#/app/mapa"]', texto: '**Mapa**: seguimiento hacia la parada, con distancia y tiempo que se actualizan con el GPS. Avisa cuando llegas a menos de 200 m.' },
  /* 12 */ { cuando: enApp, elemento: 'a[href="#/app/envios"]', texto: '**Envíos**: lo marcado sin señal espera aquí. Todo se guarda primero en el teléfono y se envía al volver la conexión, con reintentos que **nunca duplican**.' },
  /* 13 */ { elemento: '.barra-demo .etiqueta', texto: 'Y el truco: **no hay servidor**. La API se simula en tu navegador con **SQLite compilado a WebAssembly**. Desde aquí restableces la demo o ves el código.' },
];

const faq: EntradaFaq[] = [
  { preguntas: ['¿Qué es SaiphField?', '¿Para qué sirve?', '¿Qué es esto?'], claves: ['sistema', 'saiphfield'], paso: 0,
    respuesta: 'Un sistema para empresas de servicio técnico a domicilio (instalaciones, reparaciones, mantenimiento): el **técnico** ve su plan de visitas del día y marca entrada y salida en cada casa con **GPS y foto**; el **coordinador** asigna las rutas y revisa lo dudoso desde un panel web.' },
  { preguntas: ['¿Con qué tecnologías está hecho?', '¿Qué stack usa?'], claves: ['stack', 'net', 'dotnet', 'angular', 'sql', 'docker', 'csharp'],
    respuesta: 'Backend en **ASP.NET Core** (C#) con **SQL Server** (EF Core para escribir y Dapper para leer), JWT y Docker. Frontend en **Angular** como **PWA** instalable. Clean Architecture y CI en GitHub Actions.' },
  { preguntas: ['¿Cómo funciona sin servidor?', '¿Dónde está la API de la demo?', '¿Usa WebAssembly?'], claves: ['webassembly', 'servidor', 'api', 'sqlite', 'demo', 'backend'], paso: 13,
    respuesta: 'Es el mismo frontend Angular, pero un **interceptor** responde las llamadas a /api con un servidor simulado en TypeScript que usa **SQLite compilado a WebAssembly**. La API real es .NET con SQL Server.' },
  { preguntas: ['¿Dónde se guardan mis cambios?', '¿Cómo reinicio la demo?'], claves: ['base', 'restablecer', 'reiniciar', 'borrar'], paso: 13,
    respuesta: 'Solo en **tu navegador**. Para empezar de cero, toca la etiqueta **DEMO** arriba a la derecha y elige **Restablecer demo**.' },
  { preguntas: ['¿Funciona sin internet?', '¿Qué pasa si no hay señal?'], claves: ['conexion', 'sin', 'cola', 'envio', 'pendiente', 'sincroniza'], paso: 12,
    respuesta: 'Sí: es **offline-first**. Cada marcación se guarda primero en el teléfono (IndexedDB) y se envía cuando vuelve la señal: al abrir la app, al volver la red, cada minuto y, en Android, aun con la app cerrada (Background Sync).' },
  { preguntas: ['¿Cómo se evita falsear la ubicación?', '¿Dónde se valida el GPS?'], claves: ['gps', 'falsear', 'mentir', 'distancia', 'validar', 'trampa'], paso: 10,
    respuesta: 'El teléfono **solo envía las coordenadas**; el **servidor** calcula la distancia al domicilio (fórmula de Haversine) y decide con un margen de **200 m**. La app no tiene la última palabra.' },
  { preguntas: ['¿Y si cambian la hora del teléfono?'], claves: ['hora', 'reloj', 'fecha'],
    respuesta: 'Se guardan **dos horas**: la del servidor, que no se puede falsificar, y la del teléfono. Si la del teléfono no es creíble, la marcación queda en revisión.' },
  { preguntas: ['¿Se puede guardar dos veces la misma marcación?', 'Duplicados al reintentar'], claves: ['duplica', 'duplicado', 'doble', 'reintento', 'idempotente'],
    respuesta: 'No. Cada marcación lleva un identificador único (GUID) creado en el teléfono; si llega dos veces, el servidor responde igual sin guardarla de nuevo. Además hay un **índice único** en la base como garantía.' },
  { preguntas: ['¿Cómo se instala la app?', '¿Hay que descargar un APK?'], claves: ['instalar', 'pwa', 'apk', 'actualizar', 'actualizacion', 'casa'], paso: 7,
    respuesta: 'Se instala **desde un link** (es una PWA), sin tienda de apps. Las actualizaciones llegan solas, y el servidor puede exigir una versión mínima si hace falta corregir algo urgente.' },
  { preguntas: ['¿Con qué usuario entro?', '¿Qué roles hay?'], claves: ['rol', 'coordinador', 'tecnico', 'clave', 'contraseña'], paso: 0,
    respuesta: 'Dos: el **coordinador** usa el panel (coordinador / coordinador1234) y el **técnico** usa la app (tecnico_test / test1234). En el inicio de sesión hay un botón para cada uno.' },
  { preguntas: ['¿Cómo se asignan las rutas?'], claves: ['asignar', 'asignacion', 'ruta', 'plan', 'visita'], paso: 2,
    respuesta: 'En **Asignación de rutas**, con «+ Nueva asignación»: eliges técnico, domicilios y rango de días, ves una vista previa y guardas. Un domicilio tiene como máximo una visita por día.' },
  { preguntas: ['¿Qué es la revisión de marcaciones?'], claves: ['revision', 'aprobar', 'rechazar', 'dudosa'], paso: 5,
    respuesta: 'Las marcaciones dudosas (lejos del domicilio o con hora poco creíble) llegan al coordinador con su foto, y él las **aprueba o rechaza**.' },
  { preguntas: ['¿Cómo funciona el mapa?'], claves: ['mapa', 'navegar', 'llegar', 'uber'], paso: 11,
    respuesta: 'Muestra la ruta por calles hasta la parada elegida, con distancia y tiempo que se actualizan con el GPS, y avisa «llegaste» a menos de 200 m.' },
  { preguntas: ['¿Cómo marco si no tengo cámara?', 'La foto de la demo'], claves: ['camara', 'marcar', 'entrada', 'salida'], paso: 10,
    respuesta: 'En la demo, si tu computador no tiene cámara, se genera una **foto de ejemplo**. En el celular real se usa la cámara y el GPS.' },
  { preguntas: ['¿Tiene pruebas?', '¿Cómo se prueba?'], claves: ['pruebas', 'tests', 'calidad', 'ci', 'actions'],
    respuesta: '**138 pruebas** unitarias del backend, **30** del frontend y **69 escenarios** de punta a punta. La integración continua (GitHub Actions) corre las pruebas y construye la imagen Docker en cada push.' },
  { preguntas: ['¿Qué arquitectura usa?'], claves: ['arquitectura', 'clean', 'capas', 'dominio'],
    respuesta: '**Clean Architecture**: Domain ← Application ← Infrastructure / Api. Las reglas del negocio no dependen de la base de datos ni del framework.' },
  { preguntas: ['¿Dónde está el código?', '¿Es de código abierto?'], claves: ['github', 'abierto'],
    respuesta: 'Sí, es de código abierto: **github.com/HgNebula/saiphfield**. También lo abres desde la etiqueta **DEMO** → «Ver código».' },
  { preguntas: ['¿Quién lo hizo?', '¿Es un proyecto real?'], claves: ['autor', 'darlan', 'quien', 'personal'],
    respuesta: 'Es un **proyecto personal de Darlan Garcés** para practicar el stack .NET + Angular. Los datos son inventados.' },
  { preguntas: ['¿Cómo lo corro en mi computador?', '¿Tiene Docker?'], claves: ['docker', 'domicilio', 'correr', 'ejecutar', 'compose'],
    respuesta: 'Con Docker es un comando: `docker compose up --build` levanta SQL Server, la API y la web. El README del repositorio tiene también los pasos sin Docker.' },
  { preguntas: ['¿Quién eres?', '¿Eres una inteligencia artificial?', '¿Qué es ORI?'], claves: ['ori', 'eres', 'bot', 'ia', 'inteligencia', 'chatgpt'],
    respuesta: '¡Soy **ORI**, la versión en dibujo de Darlan! No soy una inteligencia artificial: busco tu pregunta en una lista de preguntas frecuentes, y todo corre en tu navegador.' },
];

export function iniciarOri(): void {
  crearOri({
    proyecto: 'SaiphField',
    clave: 'saiphfield',
    lado: 'der',
    abajo: 12,
    retraso: 900,
    pregunta: '¿Quieres que te muestre cómo funciona **SaiphField**? Vemos el panel y la app del celular.',
    fuente: '/pueblo/pixelify.woff2', // la fuente del portafolio (si no existe, usa la del sistema)
    tutorial,
    faq,
    sugerencias: ['¿Qué es SaiphField?', '¿Funciona sin internet?', '¿Cómo se evita falsear la ubicación?', '¿Con qué tecnologías está hecho?'],
  });
}
