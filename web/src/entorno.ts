// Entorno de la app. En el build normal todo esto está apagado y vacío: la app habla con la API real.
// El build `demo` (ng build --configuration demo) reemplaza este archivo por `entorno.demo.ts` (ver angular.json),
// así el código de la demo NUNCA entra en el build normal.
import type { HttpInterceptorFn } from '@angular/common/http';
import type { Type } from '@angular/core';

/** true solo en el build de demostración (API simulada en el navegador). */
export const DEMO = false;
/** Interceptores extra (la demo agrega el que responde las peticiones `/api` dentro del navegador). */
export const interceptoresDemo: HttpInterceptorFn[] = [];
/** Componentes que se agregan sobre toda la app (la demo agrega su etiqueta «DEMO»). */
export const componentesDemo: Type<unknown>[] = [];
/** Genera una foto de ejemplo (solo demo: para marcar desde un computador sin cámara). */
export const fotoDeEjemplo: ((nombreDomicilio: string) => Promise<Blob>) | null = null;
