import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../core/api/admin.service';
import { ToastService } from '../../core/ui/toast.service';
import { RegistroUsuarioRequest, Usuario } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { mensajeError } from '../../shared/formato';

const ROLES = [
  { valor: 'ROLE_EMPLEADO', texto: 'Empleado', clase: 'b-info' },
  { valor: 'ROLE_JEFE', texto: 'Jefe', clase: 'b-pending' },
  { valor: 'ROLE_ADMIN_RRHH', texto: 'Admin RR.HH.', clase: 'b-violet' },
];

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Colaboradores</h1><p>Directorio de la empresa, roles y saldos de vacaciones.</p></div>
        <div class="row">
          <div class="search"><app-icon name="search" [size]="16" /><input class="input" placeholder="Buscar colaborador…" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" /></div>
          <button class="btn btn-primary" (click)="abrir()"><app-icon name="plus" [size]="16" /> Registrar colaborador</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Colaborador</th><th>Roles</th><th>Jefe directo</th><th>Vacaciones</th><th>Estado</th></tr></thead>
            <tbody>
              @for (u of filtrados(); track u.id) {
                <tr>
                  <td><div class="row"><div class="avatar">{{ iniciales(u.nombreCompleto) }}</div><div><div class="cell-main">{{ u.nombreCompleto }}</div><div class="cell-sub">{{ u.email }}</div></div></div></td>
                  <td><div class="row wrap">@for (r of u.roles; track r) { <span class="badge plain" [class]="'badge plain ' + claseRol(r)">{{ textoRol(r) }}</span> }</div></td>
                  <td class="muted">{{ u.emailJefeDirecto ?? '—' }}</td>
                  <td style="min-width:150px"><div class="row"><b>{{ u.diasVacacionesDisponibles }}</b><div class="progress grow"><span [style.width.%]="u.diasVacacionesDisponibles / 30 * 100"></span></div></div></td>
                  <td><span class="badge" [class]="'badge ' + (u.activo ? 'b-approved' : 'b-neutral')">{{ u.activo ? 'Activo' : 'Inactivo' }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="5"><div class="empty">No hay colaboradores para mostrar.</div></td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    @if (formAbierto()) {
      <div class="modal-backdrop" (click)="formAbierto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header"><h3>Registrar colaborador</h3><button class="btn btn-ghost btn-icon" (click)="formAbierto.set(false)"><app-icon name="x" /></button></div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="field full"><label>Nombre completo</label><input class="input" [(ngModel)]="form.nombreCompleto" /></div>
              <div class="field"><label>Correo</label><input class="input" type="email" [(ngModel)]="form.email" /></div>
              <div class="field"><label>Contraseña inicial</label><input class="input" type="password" [(ngModel)]="form.password" autocomplete="new-password" /><span class="hint">Mínimo 6 caracteres.</span></div>
              <div class="field"><label>Rol</label>
                <select class="select" [(ngModel)]="rol">@for (r of roles; track r.valor) { <option [value]="r.valor">{{ r.texto }}</option> }</select>
              </div>
              <div class="field"><label>Días de vacaciones</label><input class="input" type="number" min="0" [(ngModel)]="form.diasVacacionesDisponibles" /></div>
              <div class="field full"><label>Jefe directo</label>
                <select class="select" [(ngModel)]="form.emailJefeDirecto">
                  <option [ngValue]="undefined">— Sin jefe directo —</option>
                  @for (j of jefes(); track j.id) { <option [value]="j.email">{{ j.nombreCompleto }}</option> }
                </select>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" (click)="formAbierto.set(false)">Cancelar</button>
            <button class="btn btn-primary" (click)="guardar()" [disabled]="guardando() || !form.nombreCompleto.trim() || !form.email.trim() || form.password.length < 6">
              @if (guardando()) { <span class="spinner"></span> } Registrar
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .search { position: relative; width: 240px; }
    .search app-icon { position: absolute; left: 11px; top: 11px; color: var(--text-3); }
    .search .input { padding-left: 34px; height: 38px; }
    .grow { flex: 1; }
  `],
})
export class UsuariosComponent implements OnInit {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  readonly usuarios = signal<Usuario[]>([]);
  readonly busqueda = signal('');
  readonly formAbierto = signal(false);
  readonly guardando = signal(false);
  readonly roles = ROLES;
  rol = 'ROLE_EMPLEADO';
  form: RegistroUsuarioRequest = this.vacio();

  readonly filtrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.usuarios().filter(u => !q || u.nombreCompleto.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  });
  readonly jefes = computed(() => this.usuarios().filter(u => u.roles.some(r => r !== 'ROLE_EMPLEADO')));

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.api.usuarios().subscribe(data => this.usuarios.set(data));
  }

  abrir(): void {
    this.form = this.vacio();
    this.rol = 'ROLE_EMPLEADO';
    this.formAbierto.set(true);
  }

  guardar(): void {
    this.guardando.set(true);
    this.api.registrarUsuario({ ...this.form, email: this.form.email.trim(), roles: [this.rol] }).subscribe({
      next: u => {
        this.toast.exito('Colaborador registrado', `${u.nombreCompleto} ya puede iniciar sesión.`);
        this.formAbierto.set(false);
        this.guardando.set(false);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.toast.error('No se pudo registrar', mensajeError(err, 'Revisa los datos.'));
      },
    });
  }

  textoRol(r: string): string { return ROLES.find(x => x.valor === r)?.texto ?? r; }
  claseRol(r: string): string { return ROLES.find(x => x.valor === r)?.clase ?? 'b-neutral'; }
  iniciales(n: string): string {
    return n.replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  private vacio(): RegistroUsuarioRequest {
    return { nombreCompleto: '', email: '', password: '', diasVacacionesDisponibles: 15, roles: [], emailJefeDirecto: undefined };
  }
}
