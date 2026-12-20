// Entorno de la DEMO pública (portafolio). Reemplaza a `entorno.ts` en el build `demo` (ver angular.json).
// La API no existe: cada petición `/api/...` la responde un servidor simulado con SQLite en WebAssembly.
import type { HttpInterceptorFn } from '@angular/common/http';
import type { Type } from '@angular/core';
import { BarraDemo } from './app/core/demo/barra-demo';
import { fotoDeEjemplo as generarFoto } from './app/core/demo/fotos-demo';
import { interceptorDemo } from './app/core/demo/interceptor-demo';

export const DEMO = true;
export const interceptoresDemo: HttpInterceptorFn[] = [interceptorDemo];
export const componentesDemo: Type<unknown>[] = [BarraDemo];
export const fotoDeEjemplo: ((nombreDomicilio: string) => Promise<Blob>) | null = generarFoto;
