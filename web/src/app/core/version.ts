/**
 * Número de versión de ESTA compilación de la app (entero). La API publica `GET /api/version` -> `versionMinima`: si
 * este número es menor, la app bloquea la pantalla con «Necesitas actualizar» (equivalente al force-update de la app Android).
 *
 * Cuándo subirlo: al publicar un cambio que NO es compatible con la versión anterior (un cambio de contrato de la API,
 * un arreglo crítico). Después se sube `App:VersionMinima` en el servidor al mismo número. Los cambios menores no hace
 * falta: el aviso opcional «Hay una versión nueva» ya los cubre.
 */
export const VERSION_APP = 2;
