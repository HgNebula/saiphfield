import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LoginRespuesta, Rol } from './modelos';

export interface UsuarioSesion {
  username: string;
  nombre: string;
  rol: Rol;
  /** Cuándo vence el token (milisegundos desde 1970). */
  vence: number;
}

const CLAVE = 'saiphfield.sesion';

/**
 * Un JWT son tres partes separadas por puntos: cabecera.DATOS.firma. Los datos (el «payload») están en Base64URL
 * y cualquiera puede LEERLOS, pero nadie puede modificarlos sin romper la firma. Aquí solo se leen para saber el
 * nombre, el rol y el vencimiento y adaptar la pantalla: la seguridad de verdad la hace el servidor, que valida
 * la firma en cada petición. Que el rol «diga» ADMIN en el navegador no da ningún permiso por sí solo.
 */
export function leerDatosDelToken(token: string): UsuarioSesion | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const datos = JSON.parse(new TextDecoder().decode(bytes)) as { sub: string; nombre?: string; role: Rol; exp: number };
    return { username: datos.sub, nombre: datos.nombre ?? datos.sub, rol: datos.role, vence: datos.exp * 1000 };
  } catch {
    return null; // un token mal formado se trata como «sin sesión»
  }
}

/** Quién está conectado. Es el único lugar que toca el token. */
@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(this.recuperar());
  readonly token = this._token.asReadonly();
  readonly usuario = computed(() => (this._token() ? leerDatosDelToken(this._token()!) : null));
  readonly estaAutenticado = computed(() => this.usuario() !== null);

  /** A dónde mandar a cada rol después de entrar. */
  rutaInicial(): string {
    return this.usuario()?.rol === 'TECNICO' ? '/app' : '/panel';
  }

  /**
   * Un solo formulario para todos. El panel (admin/coordinador) y la app del técnico tienen cada uno su login en la
   * API: se prueba primero el del panel y, si responde «403 este rol no entra aquí», se prueba el del técnico.
   */
  async entrar(username: string, password: string): Promise<void> {
    let respuesta: LoginRespuesta;
    try {
      respuesta = await firstValueFrom(this.http.post<LoginRespuesta>('/api/auth/login', { username, password }));
    } catch (e) {
      if (!(e instanceof HttpErrorResponse && e.status === 403)) throw e;
      respuesta = await firstValueFrom(this.http.post<LoginRespuesta>('/api/mobile/auth/login', { username, password }));
    }
    this.guardar(respuesta.token);
  }

  salir(): void {
    this._token.set(null);
    try {
      localStorage.removeItem(CLAVE);
    } catch {
      /* almacenamiento bloqueado: la sesión solo vivía en memoria */
    }
    void this.router.navigateByUrl('/login');
  }

  private guardar(token: string): void {
    this._token.set(token);
    try {
      localStorage.setItem(CLAVE, token);
    } catch {
      /* sin almacenamiento: la sesión dura hasta cerrar la pestaña */
    }
  }

  private recuperar(): string | null {
    try {
      const token = localStorage.getItem(CLAVE);
      const datos = token ? leerDatosDelToken(token) : null;
      if (token && datos && datos.vence > Date.now()) return token; // un token vencido se descarta al abrir
      if (token) localStorage.removeItem(CLAVE);
    } catch {
      /* ignorado */
    }
    return null;
  }
}
