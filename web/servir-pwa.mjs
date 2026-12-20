// Sirve la versión de PRODUCCIÓN de la web (dist/web/browser) para probar la PWA: instalación, modo sin conexión y avisos
// de versión nueva. `ng serve` no sirve para esto porque en desarrollo el service worker está apagado.
//   1) npx ng build      2) node servir-pwa.mjs      3) abrir http://localhost:4200
// Reenvía /api a la API (http://localhost:5080), igual que el proxy de desarrollo.
import { createServer, request } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const RAIZ = join(import.meta.dirname, 'dist', 'web', 'browser')
const PUERTO = Number(process.env.PUERTO ?? 4200)
const API = { host: '127.0.0.1', port: 5080 }
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
}

createServer((req, res) => {
  if (req.url.startsWith('/api')) {
    const salida = request({ ...API, path: req.url, method: req.method, headers: { ...req.headers, host: `${API.host}:${API.port}` } }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers)
      r.pipe(res)
    })
    salida.on('error', () => { res.writeHead(502); res.end('La API no responde') })
    req.pipe(salida)
    return
  }

  const ruta = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\])+/, '')
  let archivo = join(RAIZ, ruta)
  if (!archivo.startsWith(RAIZ) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = join(RAIZ, 'index.html') // rutas de Angular -> index.html

  const ext = extname(archivo)
  // El service worker y su lista de archivos NUNCA se guardan en el caché del navegador: así detectan siempre lo último que se publicó.
  const sinCache = /ngsw(-worker)?\.js$|sw-sync\.js$|ngsw\.json$|manifest\.webmanifest$|index\.html$/.test(archivo)
  res.writeHead(200, { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream', 'Cache-Control': sinCache ? 'no-cache' : 'public, max-age=3600' })
  createReadStream(archivo).pipe(res)
}).listen(PUERTO, '127.0.0.1', () => console.log(`PWA en http://localhost:${PUERTO}  (API -> :${API.port})`))
