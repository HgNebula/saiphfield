import { Routes } from '@angular/router';
import { soloRoles } from './core/guardias';

// Cada pantalla se carga solo cuando se visita (`loadComponent` con import dinámico): el navegador no descarga
// el panel del coordinador si entra un técnico, y la primera carga pesa menos.
export const routes: Routes = [
  { path: 'instalar', loadComponent: () => import('./features/instalar/instalar').then((m) => m.Instalar) },
  { path: 'login', loadComponent: () => import('./features/login/login').then((m) => m.Login) },
  {
    path: 'panel',
    canActivate: [soloRoles('ADMIN', 'COORDINADOR')],
    loadComponent: () => import('./features/panel/panel-shell').then((m) => m.PanelShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'asignacion' },
      { path: 'asignacion', loadComponent: () => import('./features/panel/asignacion/asignacion').then((m) => m.Asignacion) },
      { path: 'domicilios', loadComponent: () => import('./features/panel/domicilios/domicilios').then((m) => m.Domicilios) },
      { path: 'revision', loadComponent: () => import('./features/panel/revision/revision').then((m) => m.Revision) },
    ],
  },
  {
    path: 'app',
    canActivate: [soloRoles('TECNICO')],
    loadComponent: () => import('./features/tecnico/shell').then((m) => m.TecShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'hoy' },
      { path: 'hoy', loadComponent: () => import('./features/tecnico/hoy').then((m) => m.Hoy) },
      { path: 'mapa', loadComponent: () => import('./features/tecnico/mapa').then((m) => m.Mapa) },
      { path: 'envios', loadComponent: () => import('./features/tecnico/envios').then((m) => m.Envios) },
      { path: 'marcar/:planId', loadComponent: () => import('./features/tecnico/marcar').then((m) => m.Marcar) },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
