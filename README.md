# SaiphField · .NET + Angular

[![CI](https://github.com/HgNebula/saiphfield/actions/workflows/ci.yml/badge.svg)](https://github.com/HgNebula/saiphfield/actions/workflows/ci.yml)

Sistema para **empresas de servicio técnico a domicilio** (agenda de visitas a domicilios y registro de llegada/salida con GPS y foto) hecho con **ASP.NET Core + SQL Server** en el backend y **Angular** en el frontend. Incluye un panel web para el coordinador y una **PWA offline-first** para el técnico en la calle: instalable desde un link, funciona sin señal, guarda las marcaciones en el teléfono y las envía cuando vuelve la conexión.

Proyecto personal para practicar el stack que más piden las vacantes de desarrollo (C#/.NET, SQL Server, JWT, Angular, pruebas, Docker, CI). Los datos de ejemplo son inventados.

<p align="center">
  <img src="docs/img/hoy.png" width="260" alt="Visitas de hoy" />
  <img src="docs/img/marcar.png" width="260" alt="Registro de llegada con foto y GPS" />
</p>
<p align="center">
  <img src="docs/img/panel.png" width="790" alt="Panel del coordinador" />
</p>

## Qué hace

**Técnico (celular, PWA)**
- **Plan de hoy** como línea de tiempo, con anillo de avance y siguiente parada.
- **Mapa con seguimiento tipo Uber**: ruta por calles hasta la parada elegida, distancia y tiempo que se actualizan con el GPS, aviso de «llegaste» a ≤ 200 m.
- **Marcar entrada/salida** con cámara y GPS. La distancia al domicilio se valida **en el servidor**, nunca en el cliente.
- **Offline-first**: lo que se hace se guarda primero en IndexedDB (`PENDIENTE_ENVIO`) y se envía después, con reintentos seguros (idempotentes).
- **Instalable desde un link** y con **actualizaciones instantáneas** (sin APK): aviso de versión nueva y pantalla de actualización obligatoria controlada desde el servidor.

**Coordinador (computador)**: asignación de rutas con vista previa de rangos, alta de domicilios, revisión de marcaciones dudosas con foto.

## Decisiones de diseño que vale la pena mirar

| Problema | Solución |
|---|---|
| El teléfono reintenta y el servidor podría guardar dos veces | **Idempotencia**: cada marcación lleva un `clienteId` (GUID); el servidor responde igual si ya lo tiene. Índice único `(Técnico, ClienteId)` como garantía real |
| «Un punto, una visita por día» con dos coordinadores guardando a la vez | **Defensa en profundidad**: comprobación en código (mensaje claro) + `UNIQUE` en la base (garantía). 10 peticiones simultáneas → un `201`, nueve `409`, ningún `500` |
| Un teléfono con la hora cambiada | Se guardan **dos horas**: la del servidor (no falsificable) y la del teléfono; si no es creíble queda en revisión |
| Mentir con las coordenadas | El cliente solo envía coordenadas; **el servidor** calcula Haversine y decide (margen 200 m) |
| El navegador puede borrar IndexedDB | Almacenamiento persistente, aviso visible de pendientes, copia `.json`, estados `ERROR` que conservan foto y coordenadas, nunca se borra la cola por un 401 |
| Enviar con la app cerrada | Service worker propio con **Background Sync** (Chrome/Android) + reintentos al abrir, al volver la red y cada minuto |
| Arreglar un fallo sin pasar un APK nuevo | PWA + `GET /api/version` (versión mínima) → pantalla «Necesitas actualizar» |
| Fallos que las pruebas unitarias no ven | Se encontraron dos solo ejecutando el sistema completo (cultura decimal del servidor, nombres de esquema de Swagger); ver la documentación |

Arquitectura (Clean Architecture): `Domain` ← `Application` ← `Infrastructure` / `Api`. EF Core para escribir y Dapper con procedimientos almacenados para leer, scripts SQL versionados con DbUp, contraseñas con BCrypt, JWT, Serilog, Swagger.

> **Documentación completa, paso a paso y con los conceptos explicados: [`docs/DOCUMENTACION.md`](docs/DOCUMENTACION.md)** (decisiones, pruebas, riesgos del modo sin conexión).

## Demo en vivo (sin instalar nada)

**https://hgnebula.github.io/demos/saiphfield/index.html**

- Es el mismo frontend Angular. En lugar de la API real, un interceptor responde las llamadas `/api` con un servidor simulado en TypeScript que usa **SQLite compilado a WebAssembly** ([sql.js](https://sql.js.org)).
- Los datos se guardan solo en el navegador de quien la prueba.
- Al entrar, **ORI** (una mascota guía) ofrece un tutorial del panel y de la app, y luego responde preguntas frecuentes. El guion está en [`ori-saiphfield.ts`](web/src/app/core/demo/ori-saiphfield.ts); la mascota viene del proyecto ori-guia, copiada en `web/src/app/core/demo/ori/`.
- El código está en [`web/src/app/core/demo/`](web/src/app/core/demo/) y solo entra al compilar con `npx ng build --configuration demo`, gracias a `fileReplacements` de `src/entorno.ts`. El build normal no lo incluye.

## Probarlo con Docker (un comando)

```bash
cp .env.example .env        # cambia SA_PASSWORD y JWT_CLAVE
docker compose up --build   # SQL Server + API + web
```
Abre http://localhost:8080 · usuarios de demostración: `coordinador` / `coordinador1234` (panel) y `tecnico_test` / `test1234` (técnico). Swagger en `/swagger` solo en desarrollo.

Una sola imagen (`Dockerfile`): la API sirve también la web compilada, así que hay un contenedor y un dominio, sin CORS. Detrás de un proxy con HTTPS (Railway, Azure, Coolify, Caddy) funciona tal cual: respeta `X-Forwarded-*`. Si la plataforma asigna otro puerto, define `ASPNETCORE_HTTP_PORTS`. Variables principales: `ConnectionStrings__SaiphField`, `Jwt__Clave`, `Base__MigrarAlIniciar`, `Base__SembrarDatosDemo`, `App__VersionMinima`.

## Arrancar en desarrollo

**Requisitos:** .NET SDK 10, SQL Server Express (instancia `SQLEXPRESS`; cualquier SQL Server sirve), Node 20+.

```bash
git clone <este repositorio> && cd saiphfield

# 1) Clave del JWT (OBLIGATORIA: sin ella la API se niega a arrancar). Se guarda fuera del repositorio, por máquina.
dotnet user-secrets set "Jwt:Clave" "pon-aqui-un-texto-aleatorio-largo-de-mas-de-32-caracteres" --project src/SaiphField.Api

# 2) Si tu SQL Server NO es .\SQLEXPRESS con autenticación de Windows, cambia la cadena de conexión SIN tocar el repositorio:
dotnet user-secrets set "ConnectionStrings:SaiphField" "Server=TU_SERVIDOR;Database=SaiphFieldDb;Trusted_Connection=True;TrustServerCertificate=True" --project src/SaiphField.Api

# 3) API (en modo Development crea la base, aplica los scripts SQL y siembra datos de ejemplo)
ASPNETCORE_ENVIRONMENT=Development dotnet run --project src/SaiphField.Api --no-launch-profile --urls http://localhost:5080
#    PowerShell: $env:ASPNETCORE_ENVIRONMENT="Development"; dotnet run --project src/SaiphField.Api --no-launch-profile --urls http://localhost:5080

# 4) Web, en otra terminal
cd web && npm install && npx ng serve        # http://localhost:4200  (reenvía /api a la API del 5080)
```

En Windows, **doble clic en `iniciar.cmd`** hace los pasos 3 y 4 y abre el navegador. Usuarios de ejemplo (solo desarrollo, datos inventados): `coordinador` / `coordinador1234`, `admin` / `admin1234`, `tecnico_test` / `test1234`. Swagger: http://localhost:5080/swagger

> **PowerShell bloqueado** («la ejecución de scripts está deshabilitada»): usa `npm.cmd` / `npx.cmd`, o ejecuta desde Git Bash / CMD.

## Pruebas

```bash
dotnet test                                   # 138 pruebas unitarias (dominio + aplicación)
cd web && npx ng test --watch=false           # 30 pruebas del frontend (Vitest): cola offline sobre IndexedDB, reglas de visita, geografía, fechas
node tests/e2e/e2e-admin.mjs                  # 69 escenarios de punta a punta (con la API corriendo)
```
El login permite 10 intentos por minuto por IP: si ejecutas el script de punta a punta dos veces seguidas, la segunda puede recibir 429. La integración continua (GitHub Actions) ejecuta las pruebas del backend y del frontend, compila la web y construye la imagen Docker en cada push.

## Probar la PWA (instalable, sin conexión)

`ng serve` no sirve (el service worker está apagado en desarrollo). Compila y sirve la versión de producción:
```bash
cd web && npx ng build && node servir-pwa.mjs     # http://localhost:4200
```
En el celular, por cable USB: `adb reverse tcp:4200 tcp:4200` y abre `http://localhost:4200` (en `localhost` la cámara y el GPS funcionan). La instalación como app completa y el envío en segundo plano requieren una dirección **HTTPS pública** (ver los pasos 11 y 13 de la documentación).

## Estructura

```
src/SaiphField.Domain          reglas del negocio (sin dependencias)
src/SaiphField.Application     casos de uso e interfaces
src/SaiphField.Infrastructure  SQL Server (EF Core + Dapper), scripts versionados (DbUp), JWT, archivos
src/SaiphField.Api             controladores HTTP, Swagger, sirve la web compilada
tests/                           pruebas unitarias (xUnit) y de punta a punta (Node)
web/                             Angular 22: panel del coordinador + PWA del técnico
docs/DOCUMENTACION.md            documentación explicada
Dockerfile · docker-compose.yml  imagen única y entorno completo
.github/workflows/ci.yml         integración continua
```

## Pendiente

Probar en el celular real con cámara y GPS (la instalación completa necesita HTTPS público), pruebas de integración en C# con `WebApplicationFactory`, pruebas de extremo a extremo del navegador con Playwright, publicar una demostración en línea, e importar la copia de seguridad de marcaciones pendientes.
