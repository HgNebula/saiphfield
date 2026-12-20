# SaiphField .NET: documentación del proyecto

> Este documento se actualiza con cada paso. Está escrito para **entender** qué se hizo y por qué, no solo para ejecutarlo.
> Más adelante servirá de base para una web interactiva que explique todo el proyecto.

**Estado actual (pasos 12-13):** en construcción. Backend completo y preparado para marcar sin conexión (138 pruebas unitarias + 69 escenarios de punta a punta), panel del coordinador en Angular y zona del técnico (paso 12: plan de hoy, mapa con seguimiento, marcación con cámara y GPS, cola offline en IndexedDB), esta última verificada en un recorrido de navegador pero con 30 pruebas del frontend. Última actualización: 2026-12-01.

---

## 1. Para qué existe este proyecto

Dos objetivos al mismo tiempo:

1. **Aprender y demostrar la pila .NET + SQL Server + Angular**, que es la que más piden las ofertas de desarrollo en Guayaquil.
2. **Resolver un problema típico del servicio técnico a domicilio** (instalaciones, reparaciones y mantenimiento): saber si el técnico llegó de verdad a cada domicilio, con foto y ubicación, aunque no tenga señal.

Es un proyecto nuevo, con su propia base de datos y solo datos inventados.

**Hoja de ruta: cada pieza practica lo que piden las vacantes**

| Pieza | Tecnología | Vacantes que lo piden | Estado |
|---|---|---|---|
| API (técnico + panel del coordinador) | ASP.NET Core, SQL Server, EF Core + Dapper, JWT, Swagger | 7 de 7 | **Hecha**, incluido el soporte para marcar sin conexión (138 pruebas unitarias + 69 de punta a punta) |
| Panel web del coordinador | Angular + TypeScript | 3 | **Hecho** (asignación de rutas, domicilios, revisión con foto) |
| App del técnico (celular) | Angular como app web instalable (PWA): cámara y GPS del navegador | 3 | **Hecha** (paso 12); falta probarla en el celular real |
| App nativa del técnico | Kotlin (Android) | La vacante de Android | Opcional, después |
| Integración continua y repositorio | Git, GitHub Actions, Docker | 3 | Pendiente |

## 2. Por qué estas tecnologías (análisis de ofertas)

Se revisaron 7 ofertas de empleo de desarrollo de software en Guayaquil. Lo que más se repite:

| Requisito | Ofertas |
|---|---|
| C# / .NET / ASP.NET Core | 7 de 7 |
| API REST | 6 |
| SQL Server (procedimientos almacenados, índices, optimización) | 5 |
| JWT / OAuth2 | 4 |
| Angular + TypeScript | 3 |
| Git (ramas, pull requests) | 3 |
| Clean Architecture, SOLID, pruebas unitarias | 1 |
| Swagger/OpenAPI, Postman, Serilog | 2 |

**Conclusión:** ASP.NET Core + SQL Server + JWT + Angular, escrito con Clean Architecture y pruebas. Es la misma arquitectura que Spring Boot + MySQL + React + JWT, con otras herramientas.

## 3. Reglas del negocio

Lo que el sistema tiene que cumplir, antes de escribir código:

| Regla | Dónde vive |
|---|---|
| Login por usuario y contraseña, solo para rol `TECNICO`; devuelve un token JWT | `MovilAutenticacionController` |
| El técnico ve sus visitas del día, de la semana y su historial | `MovilController` + `PlanServicio` |
| Marcar **entrada** (llegada) o **salida** (trabajo terminado) en un domicilio | `MarcacionServicio` |
| La distancia al domicilio se calcula **en el servidor**; dentro de **200 m** la marcación es válida | `Geolocalizacion` |
| Fuera de rango: pide justificación y la visita queda en **POR_REVISAR** | `Marcacion.Registrar` |
| Visita completa (`REALIZADA`) solo con una **salida válida**; entrada válida deja `EN_CURSO` | `PlanSemanal.AplicarMarcacion` |
| Un coordinador revisa las marcaciones dudosas y las aprueba o marca como sospechosas | `MarcacionAdminServicio` |

Estados de una visita: `PENDIENTE → EN_CURSO → REALIZADA`, o `POR_REVISAR` si se marcó fuera de rango, o `NO_REALIZADA`.

## 4. Bitácora (paso a paso)

> Cada entrada explica **qué se hizo, por qué y cómo comprobarlo**.

### Paso 0: preparar el entorno

Se instalan las herramientas que no estaban en este equipo:

| Herramienta | Para qué sirve |
|---|---|
| **.NET SDK 10** | Compilar y ejecutar C# y ASP.NET Core. La 10 es una versión de soporte largo (LTS) |
| **SQL Server Express** (quedó la versión 2025) | La base de datos (gratuita, limitada a 10 GB, suficiente para aprender) |
| **Angular CLI** | Crear y compilar el frontend |

**Resultado:**

- **.NET SDK 10.0.404:** instalado con `winget install Microsoft.DotNet.SDK.10`.
- **SQL Server Express:** la instalación automática con winget **falló** (código 1009): el instalador necesita permisos de administrador, que una sesión automática no puede aceptar, y Windows tenía un reinicio pendiente. Se resolvió instalándolo a mano con doble clic. Quedó **SQL Server 2025 Express (versión 17.0.1000.7)**, instancia `SQLEXPRESS`, administrada por el usuario de Windows del equipo. Se comprobó la conexión desde una consola. (El plan decía 2022; es la versión que ofrece hoy el instalador de Microsoft y funciona igual para este proyecto.)
- **HeidiSQL** (ya instalado antes) sirve como visor de la base: se conecta a SQL Server igual que a MySQL.
- **Angular CLI:** pendiente.

> **Concepto: ¿qué es una instalación "silenciosa"?** `winget install ... --silent` instala sin ventanas. Si el instalador pide elevar permisos (el aviso de Windows "¿Permitir cambios?"), una sesión sin pantalla no puede aceptarlo y falla.

### Paso 1: la estructura de la solución (Clean Architecture)

Se creó una **solución** (`SaiphField.sln`) con cinco proyectos. La regla de la Clean Architecture es que **las dependencias solo apuntan hacia adentro**: lo de afuera conoce lo de adentro, nunca al revés.

```
SaiphField.Api  ───────────►  SaiphField.Application  ───►  SaiphField.Domain
   (HTTP, Swagger)               (casos de uso, interfaces)       (reglas del negocio)
        │                                  ▲
        └────►  SaiphField.Infrastructure ┘
               (SQL Server, JWT, archivos)
```

| Proyecto | Qué contiene | Depende de |
|---|---|---|
| `SaiphField.Domain` | Entidades y reglas de negocio puras. **No depende de nada**: ni de la base de datos ni de la web | nada |
| `SaiphField.Application` | Los casos de uso ("iniciar sesión", "marcar entrada") y las interfaces que necesitan | Domain |
| `SaiphField.Infrastructure` | Lo técnico: Entity Framework, Dapper, SQL Server, JWT | Application |
| `SaiphField.Api` | Los controladores HTTP, Swagger, la configuración | Application, Infrastructure |
| `SaiphField.Domain.Tests` | Pruebas unitarias (xUnit) | Domain |

**Por qué así:** si mañana cambia la base de datos o el framework web, las reglas del negocio no se tocan. Y las reglas se pueden probar sin levantar nada (ni base de datos, ni servidor).

*Comparación con Spring Boot:* `Domain` ≈ las entidades y la lógica de `service`; `Application` ≈ las interfaces de `service`/`repository`; `Infrastructure` ≈ las implementaciones JPA; `Api` ≈ los `@RestController`.

### Paso 2: el dominio y sus pruebas

Archivos en `src/SaiphField.Domain`:

| Archivo | Qué hace |
|---|---|
| `Servicios/Geolocalizacion.cs` | Calcula la distancia entre dos coordenadas con la **fórmula de Haversine** y decide si cae dentro del margen de **200 m** |
| `Entidades/Marcacion.cs` | Al registrar una marcación calcula la distancia y si es válida. La justificación solo se guarda si estaba fuera de rango. Un coordinador puede revisarla (`OK` o `SOSPECHOSA`) |
| `Entidades/PlanSemanal.cs` | `AplicarMarcacion` decide el nuevo estado de la visita (ver tabla abajo) |
| `Entidades/Usuario.cs`, `Domicilio.cs` | Datos básicos |
| `Enumeraciones/` | `Rol`, `TipoMarcacion`, `EstadoVisita` |

**Cómo cambia el estado de una visita:**

| Marcación | ¿Dentro de 200 m? | Estado resultante | ¿Falta la salida? |
|---|---|---|---|
| Entrada | Sí | `EnCurso` | Sí |
| Salida | Sí | `Realizada` | No |
| Entrada | No | `PorRevisar` | Sí |
| Salida | No | `PorRevisar` | No |

> **Concepto: ¿qué es la fórmula de Haversine?** La Tierra es casi una esfera, así que la distancia entre dos puntos no se mide con Pitágoras. Haversine calcula la distancia más corta sobre la superficie de una esfera a partir de las latitudes y longitudes. Para cientos de metros, el error es insignificante.

> **Concepto: ¿por qué se calcula en el servidor?** Si la app dijera "estoy dentro del domicilio", cualquiera podría modificarla para mentir. Por eso la app solo manda sus coordenadas y **el servidor decide**.

**Pruebas (20, todas pasan):** mismo punto = 0 m; un grado de latitud ≈ 111 km; distancia simétrica; el límite exacto de 200 m es válido y 200,1 m no; una marcación a ~100 m es válida y a ~500 m no; la justificación se descarta si estaba dentro; las cuatro combinaciones de la tabla de estados.

Para ejecutarlas: `dotnet test` desde la carpeta del proyecto.

> **Concepto: ¿qué es una prueba unitaria?** Es un pequeño programa que llama a una pieza de código con datos conocidos y comprueba el resultado. Si alguien rompe una regla sin querer, la prueba falla y avisa antes de que llegue a producción.

### Paso 3: los casos de uso (capa Application)

Un **caso de uso** es una acción completa que el sistema ofrece: "iniciar sesión", "ver mi plan de hoy", "marcar entrada". Cada uno vive en una clase de `src/SaiphField.Application/Servicios`.

| Caso de uso | Qué hace | Reglas que aplica |
|---|---|---|
| `AutenticacionServicio` | Login de la app móvil | Solo rol Técnico (si no, 403). El mensaje de error es el mismo para "no existe", "inactivo" y "clave mala" (no se revela cuál). Si el usuario no existe se verifica igual contra un hash de relleno, para que **tarde lo mismo** y no se pueda descubrir qué usuarios existen midiendo el tiempo |
| `PlanServicio` | Plan de hoy, de la semana y historial | "Hoy" es la fecha de **Ecuador** (UTC-5), no la del servidor. La semana va de lunes a domingo |
| `MarcacionServicio` | Registrar una entrada o salida | Valida tipo, coordenadas y foto; comprueba que el plan **pertenezca al usuario** y al domicilio; calcula la distancia en el servidor; guarda marcación y cambio de estado **juntos** |

**Las "puertas" (interfaces).** Los casos de uso no conocen SQL Server ni el sistema de archivos: piden lo que necesitan mediante interfaces (`IPlanRepositorio`, `IAlmacenFotos`, `IGeneradorToken`...), y la capa Infrastructure las implementa. Por eso las reglas se prueban con implementaciones falsas, sin base de datos.

> **Concepto: inyección de dependencias.** En vez de que una clase cree lo que necesita (`new PlanRepositorio()`), lo recibe en su constructor. Quien arma las piezas es el contenedor de .NET (`DependencyInjection.cs`). Es lo mismo que `@Autowired` en Spring.

**Quién puede marcar qué:** al marcar se comprueba que el plan sea del técnico que tiene la sesión. Sin esa comprobación un técnico podría marcar sobre el plan de otro (*broken access control*, el riesgo nº 1 de OWASP). Hay una prueba que lo cubre.

**Defensa de la foto:** el tipo de archivo que declara el cliente (`Content-Type`) lo puede escribir cualquiera. Además de aceptar solo JPEG, PNG y WebP, el servidor mira los **primeros bytes** del archivo (`FirmaDeImagen.cs`): un `.exe` disfrazado de `image/jpeg` empieza con `MZ`, no con `FF D8 FF`, y se rechaza.

**Pruebas de esta capa: 43**, todas con dobles de prueba (NSubstitute) y un reloj falso para las fechas.

### Paso 4: la base de datos y la capa Infrastructure

**Scripts versionados (DbUp).** Las tablas no las crea Entity Framework: las crean scripts `.sql` numerados en `src/SaiphField.Infrastructure/Scripts`. Al iniciar en desarrollo, `Migrador.cs` crea la base si no existe y ejecuta los scripts pendientes; DbUp anota los ya aplicados en la tabla `dbo.SchemaVersions`, así **cada script corre una sola vez**. Regla de oro: *nunca se edita un script ya aplicado*; un cambio nuevo va en un script nuevo (003, 004...).

| Script | Qué crea |
|---|---|
| `001_crear_tablas.sql` | `Usuarios`, `Domicilios`, `PlanesSemanales`, `Marcaciones`, con claves primarias y foráneas, restricciones `CHECK` (rol, estado, rango de coordenadas) e índices |
| `002_procedimientos_plan.sql` | `usp_PlanPorRango` y `usp_PlanHistorial` (procedimientos almacenados) |

**La regla "un punto, una visita por día"** no está solo en el código: es una restricción `UNIQUE (DomicilioId, FechaPlaneada)` en la base. Así la regla se cumple aunque alguien escriba directo en la tabla.

> **Concepto: procedimiento almacenado.** Es una consulta guardada dentro de la base de datos, con nombre y parámetros. Ventajas: el SQL queda en un solo lugar, se puede optimizar sin recompilar la API y se puede dar permiso de ejecución sin dar acceso a las tablas.

**Entity Framework y Dapper juntos, a propósito** (`PlanRepositorio.cs`):

| Herramienta | Se usa para | Por qué |
|---|---|---|
| **Entity Framework Core** | Traer un plan y modificarlo; guardar la marcación | Sigue los cambios de los objetos y los guarda de forma atómica (todo o nada) |
| **Dapper** + procedimiento almacenado | Las listas de lectura (plan de hoy, semana, historial) | Rápido, con el SQL escrito a mano en la base |

**Seguridad (`Seguridad/`)**: contraseñas con **BCrypt** (lento a propósito y con sal aleatoria) y tokens **JWT** firmados con HS256.

> **Concepto: JWT.** Un texto con tres partes (cabecera, datos, firma). Cualquiera puede *leer* los datos (usuario, rol, vencimiento) pero nadie puede *modificarlos* sin la clave secreta, porque la firma dejaría de coincidir. El servidor no guarda sesiones: valida la firma en cada petición.

**La clave del JWT nunca está en el repositorio.** En desarrollo se guarda con `dotnet user-secrets` (fuera de la carpeta del proyecto) y en producción iría en una variable de entorno o en un almacén de secretos.

**Fotos**: `AlmacenFotosLocal` las guarda en `App_Data/fotos` con un nombre generado por el servidor (un GUID), nunca el que envía el cliente, para que nadie pueda escribir fuera de la carpeta. Está detrás de la interfaz `IAlmacenFotos`: para producción se cambiaría por una implementación que suba a la nube sin tocar los casos de uso.

**Datos de ejemplo** (`DatosDemo.cs`): solo en desarrollo y solo si la base está vacía. Usuarios `admin / admin1234`, `coordinador / coordinador1234` y `tecnico_test / test1234`; cuatro domicilios ficticios en Guayaquil y un plan semanal. Son datos inventados, sin nada del sistema real.

### Paso 5: la API (capa Api)

Los endpoints de la app del técnico viven bajo `/api/mobile` y los del panel bajo `/api/domicilios`, `/api/planes-semanales` y `/api/marcaciones`. Los mensajes de error son frases en español pensadas para mostrarse tal cual en la pantalla.

| Método y ruta | Qué hace |
|---|---|
| `POST /api/mobile/auth/login` | Devuelve el token JWT. Máximo 10 intentos por minuto y por IP |
| `GET /api/mobile/plan-semanal/hoy` | Los puntos de hoy |
| `GET /api/mobile/plan-semanal/semana` | Los puntos de la semana |
| `GET /api/mobile/plan-semanal/historial` | Semanas anteriores |
| `POST /api/mobile/marcaciones` | Registra entrada o salida (formulario con foto, máximo 10 MB) |
| `GET /api/mobile/marcaciones` | Historial de marcaciones |

Todo lo de `/api/mobile` exige un token de rol `TECNICO`, y el usuario sale **del token**, nunca de un dato que envíe el cliente.

**Cómo se arma cada petición (`Program.cs`, el orden importa):** localización → manejo de errores → registro (Serilog) → CORS → límite de intentos → autenticación → autorización → controladores.

- **Un solo lugar para los errores** (`ManejadorDeErrores.cs`): los controladores no tienen `try/catch`; lanzan una excepción del dominio y el manejador la traduce a `400/401/403/404`. Cualquier fallo inesperado responde `500` con un mensaje genérico (el detalle va solo al registro, para no revelar rutas ni consultas).
- **Swagger** (`/swagger`, solo en desarrollo): documentación interactiva con botón *Authorize* para pegar el token.
- **Serilog**: registros en consola y en archivo diario dentro de `logs/`.
- **CORS**: solo el origen `http://localhost:4200` (el futuro frontend de Angular) puede llamar a la API desde un navegador.

### Paso 6: prueba de punta a punta (y un fallo que solo apareció aquí)

Con la API corriendo contra SQL Server se probaron 14 escenarios con peticiones reales.

| Escenario | Resultado |
|---|---|
| Login correcto, clave mala, usuario inexistente, usuario admin, sin datos, inyección SQL | 200, 401, 401 (mismo mensaje), 403, 400, 401 |
| Plan sin token y con token falso | 401 |
| Entrada válida → salida válida | Visita `EN_CURSO` y luego `REALIZADA` |
| Entrada a 500 m con justificación | Se guarda y la visita queda `POR_REVISAR` |
| Marcar sobre el plan de otro técnico | 403 |
| Plan de otro domicilio | 400 |
| Ejecutable disfrazado de JPEG, sin foto, coordenadas imposibles, domicilio inexistente | 400, 400, 400, 404 |
| Foto de más de 10 MB | Rechazada |
| 12 intentos de login seguidos | Del 5.º en adelante, 429 |

**El fallo que encontró la prueba real:** al principio, *toda* marcación con coordenadas válidas se rechazaba con "Las coordenadas no son válidas". Windows está en español y allí el separador decimal es la coma: ASP.NET leyó `-2.1553` con la cultura del servidor y lo interpretó como `-21553` (el punto como separador de miles). Las 63 pruebas unitarias no podían verlo, porque no pasan por el *binding* de la petición HTTP. La solución fue fijar la **cultura invariante** (`Program.cs`): el contrato de la API es siempre con punto decimal, sin importar el idioma del servidor.

> **Lección:** las pruebas unitarias no sustituyen a las de integración. Un fallo de configuración regional solo aparece al ejecutar el sistema completo, y en producción (otro idioma de servidor) habría sido un incidente real.

### Paso 7: la API de administración (el panel del coordinador)

Hasta aquí solo existía lo que usa el **técnico**. Falta lo que hace el **coordinador**: decidir quién visita qué domicilio y revisar las marcaciones dudosas. Es lo que consumirá el frontend de Angular.

**Qué se agregó en cada capa** (la regla de las dependencias sigue igual; solo se añadieron piezas):

| Capa | Piezas nuevas |
|---|---|
| Domain | `RangoDeFechas` (los días de un rango, máximo 366); `PlanSemanal.Crear`, `CerrarComoRealizada`, `MarcarNoRealizada` |
| Application | `DomicilioServicio`, `PlanAdminServicio`, `MarcacionAdminServicio`; `IniciarSesionPanelAsync`; la excepción `ConflictoException` (HTTP 409); DTOs en `DtosAdmin.cs`; interfaces ampliadas |
| Infrastructure | Script `003_procedimientos_admin.sql` (índice y dos procedimientos paginados); repositorios ampliados; `AppDbContext` traduce el error de clave duplicada; `AlmacenFotosLocal.AbrirAsync` |
| Api | `AutenticacionController`, `DomiciliosController`, `PlanesController`, `MarcacionesController`; política de autorización `Panel` |

**Los endpoints** (todos, salvo el login, exigen un token de rol `ADMIN` o `COORDINADOR`):

| Método y ruta | Qué hace | Errores que puede dar |
|---|---|---|
| `POST /api/auth/login` | Login del panel (10 intentos/min por IP) | 400, 401, 403 (un técnico no entra), 429 |
| `GET /api/domicilios` | Lista los domicilios de clientes | |
| `POST /api/domicilios` | Crea un domicilio (el código se guarda en mayúsculas) | 400 datos o coordenadas inválidas, 409 código repetido |
| `GET /api/planes-semanales?desde&hasta&pagina` | Lista paginada (50 por página); sin fechas: hoy −7 días a hoy +14 | 400 |
| `GET /api/planes-semanales/tecnicos` | Tecnicos activos (para el selector) | |
| `POST /api/planes-semanales` | Asigna un punto a un técnico un día | 400, 404, **409** ese punto ya tiene visita ese día |
| `POST /api/planes-semanales/rango` | Asigna el mismo punto cada día de un rango; con `confirmar: false` solo hace la **vista previa** | 400, 404 |
| `PUT /api/planes-semanales/{id}` | Cambia técnico, domicilio o fecha | 404, 409 (hay choque o ya tiene marcación) |
| `DELETE /api/planes-semanales/{id}` | Elimina la asignación | 404, 409 (ya tiene marcación) |
| `GET /api/marcaciones/por-revisar?pagina` | Bandeja: fuera de rango y sin revisar | |
| `GET /api/marcaciones/{id}/foto` | La foto, para decidir con evidencia | 404 |
| `PUT /api/marcaciones/{id}/revisar` | Aprueba (`OK`) o rechaza (`SOSPECHOSA`) | 400, 404, 409 (ya revisada) |

#### Conceptos nuevos, uno por uno

> **Concepto: política de autorización.** En vez de escribir `[Authorize(Roles = "ADMIN,COORDINADOR")]` en cada controlador, se define **una vez** una política llamada `Panel` en `Program.cs` y los controladores solo dicen `[Authorize(Policy = "Panel")]`. Si mañana el rol `SUPERVISOR` también puede entrar al panel, se cambia en un solo lugar. (En Spring Security sería una expresión `hasAnyRole` centralizada.)

> **Concepto: 400 contra 409.** Un `400` significa «la petición está mal escrita» (falta un campo, una fecha imposible). Un `409 Conflict` significa «la petición está bien, pero el estado actual de los datos no la permite»: ese punto **ya** está asignado ese día. El frontend reacciona distinto: con un 400 resalta el campo; con un 409 muestra quién tiene ya ese punto.

> **Concepto: vista previa y confirmar (*dry run*).** Antes de crear 31 asignaciones, el panel pide el rango con `confirmar: false`: la API responde qué días se crearían y cuáles chocan **sin escribir nada**. El coordinador revisa y recién entonces se vuelve a llamar con `confirmar: true`. Al confirmar, los días libres se crean **todos en una sola transacción** (todo o nada) y los que chocan se omiten. Es un patrón útil siempre que una operación afecte a muchas filas.

> **Concepto: defensa en profundidad (la regla «un punto, una visita por día» se protege dos veces).**
> 1. **En el código** (`PlanAdminServicio`): se comprueba antes de guardar, para dar un mensaje claro («asignado a técnico Prueba»).
> 2. **En la base de datos** (`UNIQUE (DomicilioId, FechaPlaneada)`): es la garantía real. Dos coordinadores que pulsan «guardar» al mismo tiempo pasan ambos la comprobación 1 (ninguno ve aún lo del otro); la restricción frena al segundo. SQL Server responde con el error 2627 y `AppDbContext.GuardarCambiosAsync` lo traduce a un `409` limpio en lugar de un `500`. Si la regla viviera solo en el código, esa carrera podría duplicar filas.

> **Concepto: paginación con `OFFSET / FETCH`.** La lista de planes puede tener miles de filas; el panel pide de 50 en 50. El procedimiento `usp_PlanesAdmin` devuelve **dos resultados**: el total (para saber cuántas páginas hay) y solo la página pedida. Dapper los lee con `QueryMultiple`. Dos detalles importantes: (a) el `ORDER BY` incluye el `Id` como **desempate**; sin él, SQL Server puede ordenar filas iguales de forma distinta en cada consulta y la paginación repetiría o saltaría filas; (b) el índice `IX_Planes_Fecha ... INCLUDE (Tecnico, DomicilioId, Estado)` es un **índice cubriente**: la lista se resuelve leyendo solo el índice, sin ir a la tabla.

> **Concepto: defensa contra *path traversal*.** `GET /api/marcaciones/{id}/foto` abre un archivo del disco. Si el nombre del archivo se tomara tal cual de la base, alguien podría guardar `..\..\appsettings.json` y leer secretos. `AlmacenFotosLocal.AbrirAsync` solo abre nombres con la forma exacta que genera el servidor (32 caracteres hexadecimales y extensión `jpg/png/webp`); cualquier otro se trata como «no existe».

#### Decisiones de diseño (por si cambian de idea)

| Decisión | Por qué |
|---|---|
| Aprobar (`OK`) deja la visita **REALIZADA** y ya no pide salida | Si el coordinador da por buena la visita, el trabajo está hecho |
| Rechazar (`SOSPECHOSA`) deja la visita **NO_REALIZADA** | Así ninguna visita se queda en `POR_REVISAR` para siempre: la revisión siempre cierra el ciclo |
| Una marcación ya revisada no se puede revisar otra vez (409) | Evita que dos coordinadores se pisen |
| Solo se revisan marcaciones fuera de rango | Una marcación válida no tiene nada que revisar |
| Un plan con marcación no se edita ni se borra (409) | Dejaría la marcación apuntando a un domicilio y fecha que ya no corresponden |
| Se rechazan las coordenadas (0, 0) al crear un domicilio | Es un punto en el océano: casi seguro «no se llenó», y el geofence lo haría imposible de cumplir |
| Máximo 366 días por rango | Más que eso casi seguro es un error de tecleo (2026 por 2062) |
| Solo se asigna a usuarios **activos** con rol `TECNICO` | No tiene sentido asignar una ruta a un coordinador o a una cuenta desactivada |

**Pruebas de esta etapa:** 28 de dominio y 91 de aplicación (antes 63 en total). Cubren cada regla de la tabla anterior, además de: la vista previa **no** llama a `Agregar` ni a `GuardarCambios`; el rango confirmado guarda **una sola vez**; cambiar solo el técnico de un plan no «choca consigo mismo».

### Paso 8: prueba de punta a punta del panel (y otro fallo que solo apareció al ejecutar)

Con la API corriendo contra SQL Server se ejecutó un script (`tests/e2e/e2e-admin.mjs`, Node) con **60 escenarios** de peticiones HTTP reales. Resumen por grupos:

| Grupo | Qué se comprobó | Resultado |
|---|---|---|
| Seguridad por rol (11) | El técnico no entra al panel (403); el coordinador no entra a la app móvil (403); sin token o con token falso (401); clave mala (401) | Todo correcto |
| Domicilios (7) | Crear, código repetido con otra capitalización (409), latitud 95, coordenadas (0,0), sin nombre (400) | Todo correcto |
| Asignar un día (5) | Crear (201), mismo punto y día (409 **con el nombre de quien lo tiene**), asignar a un coordinador (400), domicilio inexistente (404), fecha mal escrita (400) | Todo correcto |
| Rango (7) | La vista previa **no escribió nada**; confirmar crea solo los días libres; repetir el rango: 0 creados y 5 conflictos; rangos inválidos (400) | Todo correcto |
| Paginación (5) | 120 filas en 3 páginas de 50, 50 y 20; **sin filas repetidas ni saltadas**; la página 4 viene vacía | Todo correcto |
| Editar y borrar (5) | Mover a un día ocupado (409) o libre (200); borrar (204) y borrar otra vez (404) | Todo correcto |
| Revisión con una marcación real (17) | Se marca desde la app móvil fuera de rango, aparece en la bandeja con nombres resueltos, la foto se descarga idéntica (68 bytes), aprobar deja `REALIZADA`, rechazar deja `NO_REALIZADA`, revisar dos veces (409), un plan con marcación no se edita ni se borra (409) | Todo correcto |
| Concurrencia (2) | **10 peticiones simultáneas** por el mismo punto y día: exactamente un `201`, nueve `409` y **ningún `500`**; en la base quedó una sola fila | Correcto |

**El fallo que encontró la prueba real:** al arrancar, Swagger (`/swagger`) respondía error 500. Los dos controladores de login (el de la app móvil y el del panel) declaraban cada uno una clase anidada llamada `LoginSolicitud`, y Swashbuckle no puede usar el mismo identificador de esquema para dos tipos distintos. Las 119 pruebas unitarias no lo veían porque no generan la documentación de Swagger. **Solución:** un único DTO compartido, `SolicitudLogin`, en `Application/Dtos`.

> **Lección (la segunda de este tipo):** hay fallos de *configuración y ensamblado* (la cultura del servidor, los nombres de esquema de Swagger, la restricción de la base) que solo aparecen al ejecutar el sistema completo. Por eso el siguiente paso natural son **pruebas de integración en C#** (`WebApplicationFactory`), para que estas comprobaciones corran solas en cada cambio y no a mano.

### Paso 9: el frontend en Angular (la «sala» del restaurante)

Hasta aquí todo era la «cocina» (la API). Este paso construye lo que se ve: una aplicación **Angular 22** en `web/`. Es **una sola aplicación** con dos zonas que se reparten por rol:

| Zona | Quién | Estado |
|---|---|---|
| `/panel` (computador) | Admin y coordinador: asignación de rutas, domicilios, revisión de marcaciones | **Hecha** |
| `/app` (celular) | Técnico: plan del día, mapa, marcar con cámara y GPS | **Hecha** (paso 12) |

> **Aclaración sobre «React contra .NET».** No compiten, son capas distintas. React Native y Angular son el **frontend** (lo que se ve y se toca). Java y .NET son el **backend** (donde viven los datos y las reglas). La pareja de este proyecto es Angular + .NET. **No se necesita React** para la cámara: el navegador del celular ya la trae (`<input type="file" capture>` o `getUserMedia`), igual que el GPS (`navigator.geolocation`). Eso sí: cámara y GPS solo funcionan por **HTTPS** (o `localhost`).

**Estructura (`web/src/app`):**

| Carpeta | Contiene |
|---|---|
| `core/` | Lo que usa toda la aplicación: `modelos.ts` (interfaces que reflejan los DTO de la API), `api.ts` (todas las llamadas HTTP), `sesion.ts` (quién está conectado y su token), `interceptor-auth.ts`, `guardias.ts`, `avisos.ts` |
| `features/login` | La pantalla de entrada, única para todos los roles |
| `features/panel/` | El marco con menú lateral y las pantallas `asignacion`, `domicilios`, `revision` |
| `features/tecnico/` | La app del celular (pendiente) |
| `shared/` | Utilidades: `fechas.ts` |

#### Conceptos de Angular, uno por uno

> **Concepto: componente.** Una pieza de pantalla con su lógica (`.ts`), su plantilla HTML y sus estilos. `Asignacion` es la pantalla de asignación de rutas; `Login` es el formulario. Son **independientes** (*standalone*): cada uno declara lo que usa en su `imports`, sin módulos aparte.

> **Concepto: señal (`signal`).** Una caja que guarda un valor y **avisa a Angular cuando cambia**. `this.cargando.set(true)` y la parte de la pantalla que usa `cargando()` se repinta sola, y solo esa parte. Angular 22 funciona sin `zone.js` (la antigua «detección de cambios por zonas»): las señales son el mecanismo. `computed(...)` es una señal derivada (por ejemplo, `estaAutenticado` se calcula a partir del token).

> **Concepto: carga diferida (*lazy loading*).** En `app.routes.ts` cada pantalla se importa con `loadComponent: () => import(...)`. El navegador solo descarga la pantalla cuando se visita: un técnico nunca baja el código del panel. La compilación lo muestra: el paquete inicial pesa 75 KB comprimido y `asignacion`, `domicilios` y `revision` son archivos aparte.

> **Concepto: interceptor.** Un «filtro» por el que pasa cada petición HTTP. El nuestro agrega `Authorization: Bearer <token>` a toda llamada a `/api` (ninguna pantalla tiene que acordarse) y, si el servidor responde `401`, cierra la sesión y manda al login. Es el equivalente de un filtro de servlet en Spring o de un *middleware* en ASP.NET.

> **Concepto: guardia de ruta.** Decide si se puede **entrar** a una ruta. `soloRoles('ADMIN', 'COORDINADOR')` protege `/panel`: sin sesión redirige al login; un técnico que escribe `/panel` en la barra vuelve a `/app`. **Ojo: es solo comodidad.** La seguridad real está en la API: aunque alguien se saltara la guardia, el servidor respondería `403` a cada petición del panel. Nunca se confía en el frontend para proteger datos.

> **Concepto: leer el JWT en el navegador.** El token tiene tres partes y la del medio (los datos: usuario, rol, vencimiento) está en Base64URL, así que el navegador la **lee** para adaptar la pantalla. Leerla no da ningún permiso: modificarla rompería la firma y el servidor la rechazaría. Un token vencido se descarta al abrir la aplicación.

> **Concepto: `proxy.conf.json`.** En desarrollo Angular corre en el puerto 4200 y la API en el 5080. El navegador llamaría a otro origen y exigiría CORS. El proxy hace que `ng serve` reenvíe todo lo que empieza por `/api` a la API: el navegador cree que habla con un solo servidor. (La API además trae CORS configurado para `localhost:4200`, por si se prefiere llamarla directo.)

> **Concepto: plantilla con control de flujo.** `@if`, `@for` (con `track`, la clave que permite repintar solo las filas que cambian) y `@empty` reemplazan a los antiguos `*ngIf` y `*ngFor`.

> **Concepto: `Promise` en lugar de `Observable`.** `HttpClient` devuelve *Observables* (flujos de RxJS). Para una petición con una sola respuesta es más legible convertirlos con `firstValueFrom` y usar `async/await`, que es lo que hace `api.ts`. Los Observables siguen siendo útiles para flujos continuos (por ejemplo, búsqueda mientras se escribe).

**Qué hace cada pantalla del panel:**

| Pantalla | Qué permite | Detalle que vale la pena entender |
|---|---|---|
| Asignación de rutas | Lista paginada por rango de fechas; crear un día; crear un **rango con vista previa**; editar; eliminar | La vista previa llama a la API con `confirmar: false`; cualquier cambio en el formulario **invalida** la vista previa (ya no corresponde a lo que se ve). Los botones Editar/Eliminar se desactivan si el plan ya tiene una marcación |
| Domicilios | Lista y alta (acepta coma decimal en las coordenadas) | La API vuelve a validar todo: el frontend solo ayuda |
| Revisión de marcaciones | Tarjetas con la foto, la distancia y la justificación; Aprobar / Rechazar | La foto necesita el token y un `<img src>` no envía cabeceras: se descarga como archivo (`blob`) y se muestra desde memoria (`URL.createObjectURL`); se libera al salir para no gastar memoria |

**Fechas:** `shared/fechas.ts`. La API define «hoy» en hora de Ecuador (UTC-5) y las marcaciones llegan en UTC; el navegador puede estar en cualquier zona. Todo se calcula y se muestra con `America/Guayaquil`, y hay pruebas que lo comprueban (a las 02:00 UTC todavía es el día anterior en Ecuador).

**Diseño:** el mismo «Cristal» del rediseño de la app móvil, definido una sola vez en `web/src/styles.css` con variables CSS. Datos en superficies sólidas de alto contraste; vidrio solo en lo que flota (menú lateral, ventanas modales, avisos).

**Cómo se probó:** 14 pruebas unitarias con **Vitest** (lectura del token con acentos, un token mal formado, mensajes de error, las tres respuestas de la guardia, fechas) y un recorrido en un navegador real (Edge) contra la API y SQL Server con 16 comprobaciones: sin sesión se redirige al login, clave mala muestra el error, la vista previa de un rango de 10 días no crea nada y al confirmar crea 10, repetir el rango da 0 y 10 omitidos, crear un domicilio, aprobar una marcación con foto real (la visita queda realizada y la tarjeta sale de la bandeja), y un técnico **no** puede abrir el panel. Sin errores en la consola del navegador.

### Paso 10: la API se prepara para el modo sin conexión (reintentos y hora del teléfono)

**La idea (*offline-first*):** el técnico marca aunque no haya señal. La app guarda la marcación en una base de datos del teléfono con el estado `PENDIENTE_ENVIO` y la envía cuando vuelve la conexión. Eso trae **dos problemas nuevos para el servidor**, y este paso los resuelve:

| Problema | Qué pasaría sin solución | Solución |
|---|---|---|
| **Duplicados.** La marcación llega al servidor pero la respuesta se pierde; la app no sabe si llegó y la reenvía | La visita quedaría con dos entradas | La app genera un **identificador único** (`clienteId`, un GUID) para cada marcación. Si el servidor ya tiene ese identificador de ese técnico, **no guarda otra** y responde igual que la primera vez, con `duplicada: true`. Reintentar es seguro |
| **La hora.** Una marcación tomada a las 10:00 sin señal llega a las 13:00 | Se registraría a las 13:00; o peor, se le creería ciegamente el reloj al teléfono, que cualquiera puede cambiar | El servidor guarda **las dos horas**: `CreadoEn` (cuándo llegó, la del servidor, no falsificable) y `CapturadoEn` (la que decía el teléfono). Si la del teléfono no es creíble, la marcación queda con `RelojSospechoso` y va a la bandeja del coordinador |

**Qué cambió en el contrato de la API** (solo campos *opcionales* nuevos: una versión anterior de la app sigue funcionando igual):

| Dónde | Campo nuevo | Para qué |
|---|---|---|
| `POST /api/mobile/marcaciones` (formulario) | `clienteId` (GUID), `capturadoEn` (ISO 8601, p. ej. `2026-12-03T15:20:00Z`) | Identificador del reintento y hora de captura. Si no se mandan, todo funciona como antes |
| Respuesta de ese `POST` | `duplicada`, `relojSospechoso` | La app sabe si ya estaba recibida y si la hora quedó en revisión |
| `GET /api/mobile/marcaciones` y la bandeja del panel | `capturadoEn`, `relojSospechoso` | El coordinador ve cuándo se tomó y cuándo llegó |

**Cuándo la hora es «sospechosa»** (`RelojDelDispositivo.cs`, lógica pura con pruebas de los límites): más de **5 minutos en el futuro**, o de **más de 72 horas de antigüedad**. No se rechaza (se perdería un dato real): se marca para revisión. Una marcación dentro de los 200 m pero con la hora sospechosa deja la visita en `POR_REVISAR`, igual que una fuera de rango.

#### Conceptos nuevos

> **Concepto: idempotencia.** Una operación es *idempotente* si hacerla una vez o diez veces deja el mismo resultado. Marcar no lo es por naturaleza (cada petición crea una fila), así que se la **vuelve** idempotente con un identificador que viaja con la petición. Es lo que usan los pagos con tarjeta («no cobrar dos veces»). Regla práctica: en un sistema donde las peticiones se reintentan, toda operación que crea algo necesita un identificador.

> **Concepto: índice único filtrado y por usuario.** `UX_Marcaciones_Tecnico_ClienteId` es único sobre `(Tecnico, ClienteId)`, **no** solo sobre `ClienteId`: así nadie puede «ocupar» el identificador de otra persona, y cada reintento se compara solo con las marcaciones del propio usuario. Es *filtrado* (`WHERE ClienteId IS NOT NULL`): las marcaciones antiguas, sin identificador, no entran y no chocan entre sí.

> **Concepto: columna calculada persistida con índice.** La bandeja del coordinador pasó a ser «fuera de rango **o** con hora sospechosa y aún sin revisar». Un `OR` en el filtro impide usar bien un índice. Solución: `RequiereRevision AS (CASE WHEN Validada = 0 OR RelojSospechoso = 1 THEN 1 ELSE 0 END) PERSISTED`: una columna que SQL Server calcula y guarda sola, sobre la que sí se puede crear un índice (`IX_Marcaciones_PorRevisar`).

> **Concepto: la carrera entre dos reintentos.** Dos reintentos casi simultáneos pasan **ambos** la comprobación «¿ya existe?» (ninguno ve aún al otro). Es la restricción UNIQUE de la base la que frena al segundo; el servidor atrapa ese conflicto y responde con la marcación ganadora en vez de un error. El mismo patrón de «defensa en profundidad» del paso 7.

**Pruebas de este paso:** 35 de dominio y 103 de aplicación (138 en total). Cubren, entre otras: el reintento no guarda nada (ni foto, ni marcación, ni cambio de plan); la carrera responde con la ganadora; sin ganadora visible el conflicto sigue siendo error; la app actual, que no manda identificador ni hora, sigue funcionando; los límites exactos de 5 minutos y 72 horas. Y de punta a punta contra SQL Server (**69 escenarios**): el mismo identificador enviado 2 veces deja **una** fila; **8 envíos simultáneos** del mismo identificador dejan **una** fila, todos responden 200 y ninguno 500; una marcación de hace 2 horas es creíble y conserva su hora; una con la hora en el futuro, o de hace 5 días, queda en revisión; datos mal escritos dan 400.

**Una limitación conocida:** cuando dos reintentos simultáneos compiten, la foto de la perdedora ya se había guardado en disco y queda sin dueño (huérfana). No afecta a los datos; se resolvería agregando un método para borrar fotos o una limpieza periódica.

### Paso 11: la web se vuelve instalable (PWA) y avisa de las versiones nuevas

**Qué es una PWA.** Una web que el navegador deja **instalar** como si fuera una app: ícono propio en el teléfono, se abre a pantalla completa sin barra de direcciones y puede arrancar sin conexión. No es un APK: no pasa por una casa, no hay que activar «orígenes desconocidos» ni pasar enlaces nuevos.

**Las tres piezas** (todas agregadas con `ng add @angular/pwa` y personalizadas):

| Pieza | Archivo | Qué hace |
|---|---|---|
| **Manifiesto** | `public/manifest.webmanifest` | La «ficha» de la app: nombre, colores, íconos, `display: standalone` (sin barra del navegador). Con ella el navegador sabe que la web se puede instalar |
| **Íconos** | `public/icons/` | Rubí con una «M»; uno *maskable* (letra dentro de la zona segura) porque Android recorta el ícono en círculo, cuadrado redondeado, etc. según el teléfono |
| **Service worker** | `ngsw-config.json` + `provideServiceWorker` | Un programa que el navegador guarda en el teléfono y que decide qué archivos servir. Guarda **toda la aplicación** (incluidas las pantallas de carga diferida) para que abra sin red. **No** guarda las respuestas de la API: los datos de trabajo irán a la base local (IndexedDB), no al caché |

> **Concepto: el service worker solo existe en producción.** En desarrollo (`ng serve`) está apagado a propósito: si guardara archivos en caché, los cambios del código no se verían. Para probar la PWA hay que compilar (`npx ng build`) y servir lo compilado: `node servir-pwa.mjs` (sirve `dist/web/browser` y reenvía `/api` a la API).

**El aviso de versión nueva** (`core/actualizacion.ts` y la barra de `app.ts`): el service worker compara cada tanto el `ngsw.json` publicado con el que tiene. Si cambió, baja los archivos nuevos **en segundo plano** y avisa (`VERSION_READY`). La app muestra «Hay una versión nueva» con un botón **Actualizar**, que aplica la versión y recarga. Se busca al abrir la app, cada 30 minutos y cada vez que se vuelve a ella desde otra. No se aplica sola a mitad de una pantalla porque podría romper lo que la persona está haciendo. *Pendiente:* que la API diga una **versión mínima** para volver el aviso obligatorio (hoy es opcional), y que actualizar **nunca** pueda vaciar la cola de marcaciones (riesgo 5 de la lista de control).

**Cómo se instala en un teléfono Android:**
1. Abrir la dirección (HTTPS) en el navegador del teléfono.
2. Menú ⋮ → **Instalar aplicación** (o «Agregar a la pantalla de inicio»). En Chrome, a veces aparece sola una barra «Instalar».
3. Aparece el ícono «SaiphField» entre sus apps y abre a pantalla completa.

**Cómo se actualiza:** se publica la web nueva; la próxima vez que la persona abre la app (con internet) sale el aviso y toca **Actualizar**. Un arreglo llega a todos sin APK ni enlace nuevo.

**Para que esto funcione en producción hace falta una dirección HTTPS pública**, por dos razones: el navegador solo permite el service worker, la cámara y el GPS en HTTPS (o `localhost`), y Chrome construye el paquete instalable (*WebAPK*) en un servidor de Google que tiene que poder descargar el manifiesto y los íconos desde internet. En Azure sirve, por ejemplo, **Azure Static Web Apps** (la web) junto a un **App Service** (la API); ambos dan HTTPS automático.

**Qué se comprobó:** con el navegador (Edge) contra la versión de producción: sin errores de instalabilidad, el service worker queda activo, el manifiesto tiene 9 íconos (uno *maskable*) y, **con la red apagada, la aplicación carga** y muestra el login completo. En el teléfono (Brave, por cable USB y `localhost`) el menú ofrece «Instalar y crear acceso directo» con el ícono y el nombre correctos y llega a pedir la confirmación de Android, **pero la instalación como app no llegó a registrarse en el sistema**: es lo esperable con `localhost`, porque el paquete se construye en un servidor externo que no puede ver el computador. Queda por **comprobar la instalación completa cuando haya una dirección HTTPS pública**.

### Paso 12: la zona del técnico (offline-first, mapa con seguimiento)

**Qué hay** (`web/src/app/features/tecnico/`, `core/local/`): cuatro pantallas dentro de un marco con barra de navegación flotante.

| Pantalla | Qué hace |
|---|---|
| **Hoy** (`hoy.ts`) | Línea de tiempo de las visitas del día, anillo de avance, tarjeta de «siguiente parada» con «Ir ahora» / «Marcar». Lee de IndexedDB: abre al instante y sin señal |
| **Mapa** (`mapa.ts`) | Paradas numeradas unidas por la ruta del día. Tocar una parada abre su hoja; **Iniciar ruta** arranca el seguimiento tipo Uber: camino por calles, distancia y tiempo que bajan con el GPS, cámara que sigue a la persona, recálculo si se desvía más de 80 m, y a ≤ 200 m el panel cambia a **¡Llegaste!** con el botón de marcar |
| **Marcar** (`marcar.ts`) | GPS + foto de la cámara (`<input capture>`), justificación si la guía dice que está lejos. **Solo guarda en el teléfono**; el envío lo hace la cola |
| **Envíos** (`envios.ts`) | Cuántas marcaciones esperan y desde hace cuánto, estado del almacenamiento, rechazadas con su motivo (reintentar / descartar), copia de seguridad `.json`, cuenta |

**Esquema de IndexedDB** (`core/local/db.ts`, Dexie, `version(1)`):

| Tabla | Clave | Índices | Contenido |
|---|---|---|---|
| `plan` | `usuario\|planId` | `usuario`, `fecha` | Copia del plan de hoy (visita + datos del domicilio) |
| `cola` | `clienteId` (GUID) | `usuario`, `estado`, `planId`, `capturadoEn` | Marcación + **foto (Blob)** + estado + intentos + último error + respuesta del servidor |
| `meta` | `clave` | | Última sincronización, etc. |

**Máquina de estados de una marcación:** `PENDIENTE_ENVIO → ENVIANDO → ENVIADA`, o `→ ERROR` si el servidor la rechaza (400/403/404/409…). Un fallo de red, de servidor (5xx), de límite (429) o de sesión (401) **no** es culpa de la marcación: vuelve a `PENDIENTE_ENVIO`. Si la app muere con una marcación en `ENVIANDO`, al abrir vuelve a `PENDIENTE_ENVIO` y se reenvía con el **mismo `clienteId`** (el servidor ya sabe ignorar duplicados, paso 10).

**Dos piezas puras que se prueban sin Angular:** `derivarVisita` (qué toca marcar combinando el estado del servidor con lo que el teléfono guardó y aún no envió: una entrada guardada hace que toque la salida, una salida guardada cierra la visita como `REALIZADA` *provisional*) y `clasificarFallo`.

> **Concepto: la base local es la fuente de verdad de la pantalla.** Las pantallas nunca esperan a la red: leen de IndexedDB y la sincronización corre aparte. Lo que la persona hace se escribe **primero** en la base y después se intenta enviar. Es lo que hace que «sin conexión» no sea un caso especial.

> **Concepto: seguimiento «tipo Uber».** Tres piezas: (1) `navigator.geolocation.watchPosition` entrega la posición cada pocos segundos (`gps.ts`, con un contador de usuarios para apagarlo cuando nadie lo usa); (2) el camino por calles viene de OSRM (`rutas.ts`) y se dibuja con Leaflet; (3) la distancia que falta se calcula **sobre la ruta**: se busca el vértice más cercano a la persona y se suma lo que queda desde ahí (`metrosRestantes`). Sin servicio de rutas se cae a una línea recta y el seguimiento y el «llegaste» siguen funcionando, porque usan la distancia directa y no necesitan internet. **La distancia del cliente es solo una guía: la que valida la marcación sigue siendo la del servidor.**

**Diseño («Bruma»):** minimalismo (tipografía grande, aire, una sola tarjeta destacada, el recorrido como línea de tiempo sin cajas) + vidrio líquido solo en lo que flota (barra de navegación con una «gota» que se desliza, panel y HUD del mapa, chip de estado). Estilos en `src/tecnico.css`, todo bajo `.tec` para no tocar el panel.

**Dependencias nuevas:** `dexie` (IndexedDB), `leaflet` (mapa), `@types/leaflet`, `fake-indexeddb` (pruebas). Mosaicos del mapa: OpenStreetMap con un filtro CSS que los desatura (los de CARTO ya exigen clave). Rutas: servidor de **demostración** de OSRM (`router.project-osrm.org`: sin clave ni garantías; para producción, uno propio o de pago). Las coordenadas de la persona viajan a ese servicio al calcular la ruta: es un dato a tener en cuenta antes de usarlo con usuarios reales.

**Cómo se probó (2026-12-01, Edge headless por CDP contra la API y SQL Server reales):** login → Hoy (plan guardado en IndexedDB) → Mapa con seguimiento (ruta por calles de 4,9 km, «Llegas en 10 min») → GPS simulado a 30 m → «¡Llegaste!» → **red cortada de verdad** (service worker en bypass + `offline`) → marcar salida con foto → queda `PENDIENTE_ENVIO` con 1 intento y el mensaje «No se pudo conectar con el servidor» → se restablece la red → pasa a `ENVIADA` (válida, 17,6 m) y la visita pasa a `REALIZADA` con 1/2 en el anillo. Sin errores en la consola. **Las pruebas unitarias nuevas (`cola.spec.ts`, `geo.spec.ts`) se ejecutaron después, ver el paso 14.

### Paso 13: instalar desde un link, actualización obligatoria y envío con la app cerrada

**El objetivo de fondo:** con una app nativa distribuida como APK, cada arreglo exige un APK nuevo y un link nuevo para todos los técnicos. Aquí se instala **una vez** desde un link y los arreglos llegan solos. Se comparó con el patrón habitual de una app Android nativa: usa un **SyncAdapter** de Android con un flag por tabla (`ESTADO_SYNC`) para lo pendiente, y un **ForceUpdateChecker** (Firebase Remote Config) para forzar la actualización. Esta etapa replica las tres ideas en la web.

| Pieza | App Android nativa (APK) | Esta app (PWA) |
|---|---|---|
| Lo pendiente | Fila SQLite con flag `ESTADO_SYNC` | Fila en IndexedDB con estado `PENDIENTE_ENVIO` |
| Enviar con la app cerrada | SyncAdapter del sistema | **Background Sync** (`public/sw-sync.js`) en Chrome/Edge/Brave-no (ver abajo); en iPhone/Firefox no existe |
| Actualización obligatoria | Firebase Remote Config + `ForceUpdateChecker` | `GET /api/version` + `VERSION_APP` (pantalla «Necesitas actualizar») |
| Instalar | APK descargado por link | `/instalar` + botón «Instalar» (`beforeinstallprompt`) |

**1. Instalar desde un link** (`core/instalacion.ts`, `features/instalar/`). El link que se le pasa al técnico es `https://…/instalar`: una página pública con el botón **Instalar la app** (Chrome/Android muestra el diálogo del navegador y construye un paquete propio, WebAPK, con ícono y pantalla completa). En iPhone no existe ese botón: la página explica Compartir → «Agregar a pantalla de inicio». Dentro de la app, la pantalla Hoy muestra un banner «Instala la app» mientras no esté instalada (se puede ocultar). Sigue valiendo lo del paso 11: la instalación completa necesita **HTTPS público**.

**2. Actualización obligatoria** (`core/actualizacion.ts`, `core/version.ts`, `Api/Controllers/VersionController.cs`). Dos niveles:
- *Opcional:* el aviso «Hay una versión nueva» (paso 11), para cambios menores.
- *Obligatoria:* la API responde `GET /api/version` → `{ versionMinima, mensaje }` desde la configuración (`App:VersionMinima`, o la variable `App__VersionMinima` en Azure: **se cambia sin volver a publicar la web**). Si `VERSION_APP` (constante de la compilación, `core/version.ts`) es menor, se tapa la app con «Necesitas actualizar» y un botón que busca la versión nueva, la aplica y recarga. Se consulta al abrir, cada 30 min, al volver a la app y al volver la red.
- **Cómo se usa:** al publicar un cambio incompatible, (1) subir `VERSION_APP` en `version.ts` y publicar la web; (2) subir `App:VersionMinima` en el servidor al mismo número. Hasta el paso 2 nadie queda bloqueado.
- **Sin conexión nunca bloquea:** solo se bloquea con una respuesta clara del servidor. Un técnico sin señal sigue marcando. El bloqueo avisa que las marcaciones pendientes siguen guardadas, y es verdad: actualizar no toca IndexedDB.
- Si el bloqueo aparece antes de que la versión nueva esté publicada, el botón dice «Todavía no se pudo descargar la versión nueva» en vez de recargar en vano.

**3. Envío con la app cerrada (Background Sync)** (`public/sw-sync.js`). El service worker de la app ahora es `sw-sync.js`, que carga el de Angular (`ngsw-worker.js`) y añade el evento `sync`: al guardar una marcación la app pide `registration.sync.register('enviar-marcaciones')`; cuando vuelve internet, el navegador despierta el worker (aunque la app esté cerrada), que lee de IndexedDB lo `PENDIENTE_ENVIO` y lo envía con el mismo contrato (`clienteId` incluido). El token de la sesión se copia a IndexedDB (un worker no lee `localStorage`) y **se borra al cerrar sesión**. Si el envío falla por red, el worker lanza un error para que el navegador reintente con pausas crecientes. Es **una vía más**, no la única: siguen el reintento al abrir, al volver la red, al volver a la pestaña, cada minuto y el botón.
- **Dónde NO funciona:** iPhone/Safari y Firefox no tienen Background Sync, y **Brave lo bloquea** (`Permission denied`). Chrome en Android sí. La app lo intenta y, si falla, simplemente quedan las otras vías.

**Cómo se probó (en el TECNO LI7 real, Chrome de Android, contra la API local):**
- El teléfono, con la versión 1 en caché, mostró «Hay una versión nueva» y al aplicarla el service worker pasó de `ngsw-worker.js` a `sw-sync.js`.
- **Background Sync:** una marcación `PENDIENTE_ENVIO` quedó `ENVIADA` con `via: "segundo-plano"` (validada a 0 m). Nota: se probó con la página abierta; «con la app cerrada» lo da el navegador, pero no se verificó cerrándola.
- **Actualización obligatoria:** con `VersionMinima = 2` y la app en versión 1 salió «Necesitas actualizar»; sin versión nueva publicada el botón mostró «Todavía no se pudo descargar…»; al publicar `VERSION_APP = 2`, el mismo botón actualizó y el bloqueo desapareció.
- La página `/instalar` mostró el botón «Instalar la app» en Chrome (el evento de instalación sí llegó). **No se instaló** de verdad: falta una dirección HTTPS pública.
- **No se pudo probar:** GPS real (Chrome y Brave dejaron el permiso de ubicación en «preguntar»; lo debe conceder la persona en el teléfono) ni la cámara real (requiere tocar el obturador).
- Pruebas unitarias: ver el paso 14 (30 pruebas del frontend ya se ejecutan; la nueva lógica de versión/instalación aún no tiene pruebas propias).

### Paso 14: pruebas que corren, integración continua y Docker

**Las pruebas del frontend corren (14 → 30).** En la PC de trabajo Vitest fallaba hasta con una prueba de una línea («failed to find the current suite»). La causa no era el código: el `node_modules` de la carpeta estaba dañado. Una instalación limpia (`rm -rf node_modules && npm ci`) lo arregló. Ya pasan las del paso 12: la **cola offline sobre IndexedDB** (con `fake-indexeddb`: se guarda primero como `PENDIENTE_ENVIO`, el envío manda `clienteId` y hora de captura, sin red no se pierde nada, un rechazo del servidor pasa a `ERROR`, lo pendiente nunca se puede descartar, lo interrumpido vuelve a la cola, clasificación de fallos), `derivarVisita`, geografía y compresión de fotos.

> **Detalle de las pruebas:** jsdom trae su propio `Blob` y `FormData`, incompatibles con `fake-indexeddb`; el spec los reemplaza por los de Node. Además `fake-indexeddb` no clona un Blob dos veces (un navegador real sí lo conserva: se vio en el teléfono), así que ahí solo se comprueba que la foto exista. Y la recuperación de envíos interrumpidos se extrajo a `Cola.recuperarInterrumpidas()` para poder probarla sola.

**Integración continua** (`.github/workflows/ci.yml`): en cada push y pull request se ejecutan `dotnet test` (138), `ng test` (30), `ng build` y la construcción de la imagen Docker. El check en rojo avisa antes de unir cambios.

**Docker** (`Dockerfile`, `docker-compose.yml`, `.env.example`). Una sola imagen en tres etapas (compilar Angular → publicar la API → runtime), donde **la API sirve también la web** desde `wwwroot`: un contenedor, un dominio, sin CORS. `docker compose up --build` levanta SQL Server + la app con datos de demostración (`Base__SembrarDatosDemo`).

Cambios en la API para esto (`Program.cs`):
- **`UseForwardedHeaders`**: detrás de Railway/Azure/Caddy el HTTPS lo termina el proxy y a la API llega HTTP; así sabe la IP real (el límite del login es por IP) y que el cliente usó HTTPS.
- **Archivos estáticos + fallback de Angular** (`/panel`, `/app/hoy`… devuelven `index.html`; `/api` y `/swagger` no). Con cabecera `no-cache` para el service worker, `ngsw.json`, el manifiesto y el index (si no, los teléfonos no detectarían las versiones nuevas).
- **Un fallo que solo apareció al ejecutar** (la tercera lección de este tipo): al principio TODOS los archivos devolvían `index.html`. El fallback de Angular es un *endpoint* que coincide con casi todo, y el middleware de archivos estáticos se salta las peticiones que ya tienen endpoint seleccionado. Se arregla llamando a `UseRouting()` explícitamente **después** de `UseStaticFiles()`.
- Los datos de demostración (usuarios con clave conocida) solo en desarrollo, o con `Base__SembrarDatosDemo=true` a propósito.

**Qué se verificó y qué no:** se publicó la API con la web en `wwwroot` y se comprobó por HTTP: `/`, `/app/hoy` y `/instalar` devuelven la web; los `.js`, íconos y el manifiesto llegan con su tipo correcto; `sw-sync.js` y el manifiesto con `no-cache`; `/api/nope` da 404; el login funciona. **No se pudo construir la imagen Docker ni probar `docker compose`** en la PC de trabajo (Docker Desktop no arranca ahí); la primera ejecución real será la del CI.

### Riesgos del modo sin conexión que HAY que abordar en la parte web (lista de control)

> Se anotan aquí para no olvidarlos: son lo que separa una web que «a veces funciona sin internet» de una que se puede usar en la calle.
>
> **Estado tras el paso 12** (la tabla de abajo sigue siendo la lista original; esto es lo que se hizo y lo que NO se comprobó):
>
> | # | Estado | Qué se hizo | Qué falta comprobar |
> |---|---|---|---|
> | 1 | **Mitigado** | `navigator.storage.persist()` al abrir; la pantalla Envíos avisa si el navegador no lo concedió; chip y contador siempre visibles; aviso si hay marcaciones esperando ≥ 2 h; copia `.json` con fotos | En un Chrome real con la PWA instalada: ¿concede `persist()`? (en Edge headless dijo que no). Falta un botón para **importar** esa copia |
> | 2 | **Hecho** | Foto reducida a 1280 px y JPEG 0,72 antes de guardarla (`imagen.ts`) | Probado solo con una imagen sintética; probar con la cámara real y ver el peso |
> | 3 | **Hecho** | Un 401 deja la marcación en `PENDIENTE_ENVIO` y la cola vive en IndexedDB aparte de la sesión: cerrar sesión no la borra y se envía al volver a entrar | Probar con un token vencido de verdad |
> | 4 | **Hecho** | Los rechazos (400/403/404/409) pasan a `ERROR` con el motivo y botones Reintentar / Descartar; foto y coordenadas se conservan | Probar de punta a punta con un plan borrado por el coordinador (solo cubierto por prueba unitaria sin ejecutar) |
> | 5 | **Parcial** | Esquema versionado con Dexie (`version(1)`); el service worker no toca IndexedDB | Aún no existe una `version(2)`: el día que haya, escribir su `upgrade` y una prueba de migración con datos en la cola |
> | 6 | **Parcial** | Mosaicos en el caché del service worker (`dataGroups`, 7 días); sin servicio de rutas se usa línea recta | No verificado: ver el mapa sin red tras visitar la zona; y que `ngsw` cachee tiles de otro origen |
> | 7 | **Hecho** | Reintento al abrir, al volver la red, al volver a la pestaña, cada 60 s y con «Enviar ahora»; **más** Background Sync (paso 13) para enviar con la app cerrada | Solo Chrome/Edge en Android y escritorio: en iPhone, Firefox y Brave la app cerrada no envía nada |
> | 8 | **Hecho** | Se compara la hora del teléfono con la cabecera `Date` del servidor y se avisa si difieren más de 2 min | No probado con un reloj desajustado de verdad |
> | 9 | Abierto | — | Decidir con uso real si hace falta la app Kotlin |

| # | Riesgo | Por qué importa | Cómo abordarlo |
|---|---|---|---|
| 1 | **El navegador puede borrar los datos guardados** (IndexedDB) si el teléfono se queda sin espacio, el usuario «limpia datos» o la web lleva semanas sin usarse | Se perderían marcaciones que **aún no se enviaron** | Pedir almacenamiento persistente (`navigator.storage.persist()`); instalar la web como app (PWA); **mostrar siempre cuántas marcaciones están pendientes** y avisar si pasan muchas horas sin poder enviar; permitir exportarlas |
| 2 | **Espacio:** cada foto pesa varios MB | Una cola de fotos llena el almacenamiento y dispara el riesgo 1 | Reducir y comprimir la foto antes de guardarla (el servidor admite hasta 10 MB; la app debería enviar mucho menos) |
| 3 | **La sesión vence** (el token dura 12 h) y puede ocurrir sin conexión | La cola no se podría enviar hasta volver a entrar | Mantener la cola al pedir un nuevo login; **nunca borrarla** por un 401 |
| 4 | **El coordinador cambia el plan mientras el técnico está sin conexión** (borra o mueve la asignación) | La API rechazará la marcación (404/409) | El estado `ERROR` con el motivo visible; el técnico no pierde la foto ni las coordenadas |
| 5 | **Actualizar la app con marcaciones pendientes** | Un cambio de esquema de la base local podría borrar la cola | Versionar el esquema domicilio (Dexie lo permite) y probar la migración; **una actualización jamás debe vaciar la cola** |
| 6 | **Mapa y rutas sin internet** | Los mosaicos del mapa y el cálculo de ruta necesitan red | Guardar en caché las zonas del plan del día; avisar cuando no haya mapa |
| 7 | **Envío en segundo plano** | Android puede detener la web; *Background Sync* no existe en todos los navegadores | No depender de él: reintentar al abrir la app, al recuperar la conexión (`online`) y con un botón «Enviar pendientes» |
| 8 | **Hora del teléfono** | Un reloj mal puesto marca todo como sospechoso | Ya cubierto en la API (este paso); la app debería avisar si su reloj difiere mucho del servidor |
| 9 | **Fiabilidad frente a una app nativa** | Una app nativa (Kotlin: base de datos local + trabajos en segundo plano garantizados) es más robusta sin señal | Si en el uso real se pierden datos, la app en Kotlin pasa a ser la siguiente fase |

### Cómo ejecutarlo

**La forma fácil:** doble clic en `iniciar.cmd` (en la carpeta del proyecto). Enciende la API y la web en dos ventanas y abre el navegador en `http://localhost:4200`; para apagar todo, se cierran esas dos ventanas. `iniciar.cmd` llama a `iniciar.ps1` saltándose el bloqueo de scripts de PowerShell solo para ese archivo. Requiere el servicio de SQL Server (SQLEXPRESS) encendido, que arranca solo con Windows. Lo que sigue es lo mismo, a mano:

```
cd saiphfield
dotnet test                                   # 138 pruebas unitarias (35 dominio + 103 aplicación)
$env:ASPNETCORE_ENVIRONMENT="Development"
dotnet run --project src/SaiphField.Api --no-launch-profile --urls http://localhost:5080
```

**Frontend (Angular):** en otra terminal, `cd web`, `npm install` (la primera vez) y `npx ng serve` (usa `npm.cmd`/`npx.cmd` si PowerShell bloquea los scripts). Se abre en `http://localhost:4200` y reenvía `/api` a la API del puerto 5080. Pruebas del frontend: `npx ng test --watch=false`.

Para probar la API a mano, abrir `http://localhost:5080/swagger`, hacer login y copiar el token con el botón *Authorize*:

- **App móvil:** `POST /api/mobile/auth/login` con `tecnico_test` / `test1234`.
- **Panel:** `POST /api/auth/login` con `coordinador` / `coordinador1234` (o `admin` / `admin1234`).

Para repetir las pruebas de punta a punta (con la API corriendo): `node tests/e2e/e2e-admin.mjs` (69 escenarios). Crean datos de prueba en la base de desarrollo, con un año distinto en cada ejecución para poder repetirlas. Ojo: el login tiene un límite de 10 intentos por minuto por IP; si se ejecuta dos veces seguidas, la segunda puede recibir 429.

### Pendiente

- **Zona del técnico:** hecha en el paso 12 (más instalación, actualización obligatoria y Background Sync en el paso 13). Quedan: publicar en HTTPS (Azure) para probar la instalación completa, ejecutar las pruebas nuevas (Vitest no arranca en la PC de trabajo), probarla en el celular real por USB (cámara y GPS reales, `persist()` en Chrome instalado), importar la copia `.json`, versión mínima obligatoria desde la API, orden sugerido de las paradas (hoy van en el orden que da la API), y cubrir lo marcado «no verificado» en la tabla de riesgos.
- Pruebas de **extremo a extremo del navegador** automatizadas (Playwright): hoy el recorrido de 16 comprobaciones es un script manual.
- Pruebas de **integración en C#** (`WebApplicationFactory` con una base de prueba): hoy los 60 escenarios de punta a punta son un script manual de Node, y la cultura y el esquema de Swagger solo se vigilan a mano.
- Respuesta `413` para fotos demasiado grandes (hoy responde 400 con otro formato de mensaje).
- **GitHub Actions** (integración continua), Dockerfile y README. El proyecto aún **no es un repositorio Git**.
- App de técnico en **Kotlin** (la vacante de Android): el cliente móvil de esta misma API.
