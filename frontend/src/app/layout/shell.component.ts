import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { IconComponent } from '../shared/icon.component';

interface ItemMenu {
  ruta: string;
  texto: string;
  icono: string;
  seccion: 'Principal' | 'Gestión' | 'Administración' | 'Ingeniería';
  roles?: string[];
}

const MENU: ItemMenu[] = [
  { ruta: '/panel', texto: 'Panel principal', icono: 'home', seccion: 'Principal' },
  { ruta: '/solicitudes', texto: 'Mis solicitudes', icono: 'file', seccion: 'Principal' },
  { ruta: '/solicitudes/nueva', texto: 'Nueva solicitud', icono: 'plus', seccion: 'Principal' },
  { ruta: '/asistente', texto: 'Asistente IA', icono: 'sparkles', seccion: 'Principal' },
  { ruta: '/politicas', texto: 'Políticas', icono: 'book', seccion: 'Principal' },
  { ruta: '/aprobaciones', texto: 'Aprobaciones', icono: 'inbox', seccion: 'Gestión', roles: ['ROLE_JEFE', 'ROLE_ADMIN_RRHH'] },
  { ruta: '/usuarios', texto: 'Colaboradores', icono: 'users', seccion: 'Administración', roles: ['ROLE_ADMIN_RRHH'] },
  { ruta: '/auditoria', texto: 'Auditoría', icono: 'shield', seccion: 'Administración', roles: ['ROLE_ADMIN_RRHH'] },
  { ruta: '/concurrencia', texto: 'Laboratorio de concurrencia', icono: 'zap', seccion: 'Ingeniería' },
];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="shell" [class.menu-abierto]="menuAbierto()">
      <aside class="sidebar">
        <div class="brand">
          <div class="logo"><app-icon name="briefcase" [size]="20" /></div>
          <div>
            <div class="brand-name">Talento<span>360</span></div>
            <div class="brand-sub">Portal corporativo RR.HH.</div>
          </div>
        </div>

        <nav>
          @for (grupo of secciones(); track grupo.seccion) {
            <div class="nav-section">{{ grupo.seccion }}</div>
            @for (item of grupo.items; track item.ruta) {
              <a [routerLink]="item.ruta" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"
                 class="nav-item" (click)="menuAbierto.set(false)">
                <app-icon [name]="item.icono" [size]="18" />
                <span>{{ item.texto }}</span>
                @if (item.ruta === '/concurrencia') { <span class="nav-tag">LAB</span> }
              </a>
            }
          }
        </nav>

        <div class="sidebar-foot">
          <div class="vac-card">
            <div class="vac-top">
              <span>Saldo de vacaciones</span>
              <app-icon name="sun" [size]="16" />
            </div>
            <div class="vac-num">{{ auth.currentUser()?.diasVacacionesDisponibles ?? 0 }} <small>días hábiles</small></div>
            <div class="vac-bar"><span [style.width.%]="porcentajeVacaciones()"></span></div>
          </div>
        </div>
      </aside>

      <div class="overlay" (click)="menuAbierto.set(false)"></div>

      <div class="main">
        <header class="topbar">
          <button class="btn btn-ghost btn-icon hamburger" (click)="menuAbierto.set(!menuAbierto())" aria-label="Menú">
            <app-icon name="menu" />
          </button>
          <div class="crumb">{{ tituloActual() }}</div>
          <div class="top-right">
            <span class="env-pill"><span class="dot"></span> Sistema operativo</span>
            <div class="user">
              <div class="avatar">{{ auth.iniciales() }}</div>
              <div class="user-text">
                <div class="user-name">{{ nombreCorto() }}</div>
                <div class="user-role">{{ auth.rolVisible() }}</div>
              </div>
            </div>
            <button class="btn btn-ghost btn-icon" title="Cerrar sesión" (click)="salir()">
              <app-icon name="logout" />
            </button>
          </div>
        </header>
        <main>
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .sidebar { width: var(--sidebar-w); background: var(--navy-900); color: #c8d3e6; display: flex; flex-direction: column; position: fixed; inset: 0 auto 0 0; z-index: 30; transition: transform .2s ease; }
    .brand { display: flex; gap: 12px; align-items: center; padding: 20px 20px 18px; border-bottom: 1px solid rgba(255,255,255,.07); }
    .logo { width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, var(--primary), #4f8bff); color: #fff; display: grid; place-items: center; box-shadow: 0 6px 14px rgba(31,94,255,.35); }
    .brand-name { color: #fff; font-weight: 700; font-size: 16px; letter-spacing: -.01em; }
    .brand-name span { color: #7ea6ff; }
    .brand-sub { font-size: 11.5px; color: #8ea0bd; }
    nav { flex: 1; overflow-y: auto; padding: 12px 12px; }
    .nav-section { font-size: 10.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #6f82a3; padding: 14px 10px 6px; }
    .nav-item { display: flex; align-items: center; gap: 11px; padding: 9px 10px; border-radius: 8px; color: #c8d3e6; font-weight: 500; font-size: 13.5px; margin-bottom: 2px; transition: background .15s, color .15s; }
    .nav-item:hover { background: rgba(255,255,255,.06); color: #fff; }
    .nav-item.active { background: rgba(79,139,255,.18); color: #fff; box-shadow: inset 3px 0 0 #4f8bff; }
    .nav-tag { margin-left: auto; font-size: 10px; font-weight: 700; background: rgba(255,196,0,.16); color: #ffcf4d; padding: 2px 6px; border-radius: 5px; letter-spacing: .05em; }
    .sidebar-foot { padding: 16px; }
    .vac-card { background: linear-gradient(135deg, #16305c, #1b3d78); border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 14px; color: #fff; }
    .vac-top { display: flex; justify-content: space-between; font-size: 12px; color: #a9bbdb; }
    .vac-num { font-size: 26px; font-weight: 700; margin: 4px 0 10px; }
    .vac-num small { font-size: 12px; font-weight: 500; color: #a9bbdb; }
    .vac-bar { height: 6px; background: rgba(255,255,255,.12); border-radius: 99px; overflow: hidden; }
    .vac-bar span { display: block; height: 100%; background: #6ee7b7; border-radius: 99px; }
    .main { flex: 1; margin-left: var(--sidebar-w); min-width: 0; display: flex; flex-direction: column; }
    .topbar { height: 62px; background: rgba(255,255,255,.85); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 12px; padding: 0 24px; position: sticky; top: 0; z-index: 20; }
    .crumb { font-weight: 600; color: var(--text-2); }
    .top-right { margin-left: auto; display: flex; align-items: center; gap: 14px; }
    .env-pill { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: var(--success); background: var(--success-50); padding: 5px 10px; border-radius: 99px; }
    .env-pill .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 3px rgba(15,157,99,.18); }
    .user { display: flex; align-items: center; gap: 10px; padding-left: 14px; border-left: 1px solid var(--border); }
    .user-name { font-weight: 600; font-size: 13px; }
    .user-role { font-size: 11.5px; color: var(--text-3); }
    .hamburger, .overlay { display: none; }
    @media (max-width: 960px) {
      .sidebar { transform: translateX(-100%); }
      .menu-abierto .sidebar { transform: none; }
      .menu-abierto .overlay { display: block; position: fixed; inset: 0; background: rgba(11,27,51,.4); z-index: 25; }
      .main { margin-left: 0; }
      .hamburger { display: inline-flex; }
      .env-pill, .user-text { display: none; }
    }
  `],
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly menuAbierto = signal(false);
  private readonly url = signal(this.router.url);

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(e => this.url.set((e as NavigationEnd).urlAfterRedirects));
  }

  readonly secciones = computed(() => {
    const visibles = MENU.filter(i => !i.roles || i.roles.some(r => this.auth.hasRole(r)));
    const orden: ItemMenu['seccion'][] = ['Principal', 'Gestión', 'Administración', 'Ingeniería'];
    return orden
      .map(seccion => ({ seccion, items: visibles.filter(i => i.seccion === seccion) }))
      .filter(g => g.items.length > 0);
  });

  readonly tituloActual = computed(() => {
    const ruta = this.url().split('?')[0];
    return MENU.find(i => i.ruta === ruta)?.texto ?? 'Portal RR.HH.';
  });

  readonly nombreCorto = computed(() =>
    (this.auth.currentUser()?.nombreCompleto ?? '').replace(/\s*\(.*\)/, ''));

  readonly porcentajeVacaciones = computed(() =>
    Math.min(100, Math.round(((this.auth.currentUser()?.diasVacacionesDisponibles ?? 0) / 30) * 100)));

  salir(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
