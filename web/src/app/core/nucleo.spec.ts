import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { mensajeDe } from './api';
import { soloRoles } from './guardias';
import { Rol } from './modelos';
import { Sesion, leerDatosDelToken } from './sesion';

/** Arma un JWT de mentira: cabecera.datos.firma, con los datos en Base64URL como hace el servidor. */
function tokenFalso(datos: object): string {
  const b64url = (o: object) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(datos)}.firma`;
}

describe('leerDatosDelToken', () => {
  it('lee usuario, nombre, rol y vencimiento (incluidos los acentos)', () => {
    const t = tokenFalso({ sub: 'maria', nombre: 'María Ñandú', role: 'COORDINADOR', exp: 1900000000 });

    expect(leerDatosDelToken(t)).toEqual({ username: 'maria', nombre: 'María Ñandú', rol: 'COORDINADOR', vence: 1900000000 * 1000 });
  });

  it('si no hay nombre usa el usuario', () => {
    expect(leerDatosDelToken(tokenFalso({ sub: 'juan', role: 'TECNICO', exp: 1 }))?.nombre).toBe('juan');
  });

  it('un token mal formado se trata como «sin sesión», no revienta', () => {
    expect(leerDatosDelToken('esto-no-es-un-jwt')).toBeNull();
    expect(leerDatosDelToken('a.%%%.c')).toBeNull();
  });
});

describe('mensajeDe', () => {
  it('usa el mensaje que manda la API', () => {
    expect(mensajeDe(new HttpErrorResponse({ status: 409, error: { exito: false, mensaje: 'Ese punto ya fue asignado' } }))).toBe('Ese punto ya fue asignado');
  });

  it('sin respuesta del servidor avisa que no hay conexión', () => {
    expect(mensajeDe(new HttpErrorResponse({ status: 0 }))).toBe('No se pudo conectar con el servidor');
  });

  it('429 pide esperar y cualquier otro error muestra el código', () => {
    expect(mensajeDe(new HttpErrorResponse({ status: 429 }))).toContain('Espera');
    expect(mensajeDe(new HttpErrorResponse({ status: 500 }))).toBe('Error 500');
    expect(mensajeDe(new Error('x'))).toBe('Ocurrió un error inesperado');
  });
});

describe('soloRoles (guardia)', () => {
  function evaluar(rol: Rol | null, ...permitidos: Rol[]) {
    const usuario = signal(rol ? { username: 'u', nombre: 'U', rol, vence: Date.now() + 1000 } : null);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Sesion, useValue: { usuario, rutaInicial: () => (rol === 'TECNICO' ? '/app' : '/panel') } }],
    });
    return TestBed.runInInjectionContext(() => soloRoles(...permitidos)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  }
  const destino = (r: unknown) => TestBed.inject(Router).serializeUrl(r as UrlTree);

  it('deja pasar al rol permitido', () => {
    expect(evaluar('COORDINADOR', 'ADMIN', 'COORDINADOR')).toBe(true);
  });

  it('sin sesión manda al login', () => {
    expect(destino(evaluar(null, 'ADMIN', 'COORDINADOR'))).toBe('/login');
  });

  it('un técnico que intenta entrar al panel vuelve a su zona', () => {
    expect(destino(evaluar('TECNICO', 'ADMIN', 'COORDINADOR'))).toBe('/app');
  });
});
