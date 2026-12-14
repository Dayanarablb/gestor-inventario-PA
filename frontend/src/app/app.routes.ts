import { Routes } from '@angular/router';
import { authGuard, invitadoGuard, rolGuard } from './core/guards/auth.guard';
import { ShellComponent } from './layout/shell.component';

const APROBADORES = ['ROLE_JEFE', 'ROLE_ADMIN_RRHH'];
const ADMIN = ['ROLE_ADMIN_RRHH'];

/** Rutas con carga diferida (lazy loading): cada pantalla se descarga solo cuando se visita. */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      { path: 'panel', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'solicitudes', loadComponent: () => import('./pages/solicitudes/mis-solicitudes.component').then(m => m.MisSolicitudesComponent) },
      { path: 'solicitudes/nueva', loadComponent: () => import('./pages/solicitudes/nueva-solicitud.component').then(m => m.NuevaSolicitudComponent) },
      { path: 'asistente', loadComponent: () => import('./pages/asistente/asistente.component').then(m => m.AsistenteComponent) },
      { path: 'politicas', loadComponent: () => import('./pages/politicas/politicas.component').then(m => m.PoliticasComponent) },
      {
        path: 'aprobaciones', canActivate: [rolGuard], data: { roles: APROBADORES },
        loadComponent: () => import('./pages/aprobaciones/aprobaciones.component').then(m => m.AprobacionesComponent),
      },
      {
        path: 'usuarios', canActivate: [rolGuard], data: { roles: ADMIN },
        loadComponent: () => import('./pages/usuarios/usuarios.component').then(m => m.UsuariosComponent),
      },
      {
        path: 'auditoria', canActivate: [rolGuard], data: { roles: ADMIN },
        loadComponent: () => import('./pages/auditoria/auditoria.component').then(m => m.AuditoriaComponent),
      },
      { path: 'concurrencia', loadComponent: () => import('./pages/concurrencia/concurrencia.component').then(m => m.ConcurrenciaComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
