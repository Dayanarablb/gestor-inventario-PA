import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { AuditoriaLog } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { fechaHora } from '../../shared/formato';

type FiltroResultado = 'todos' | 'exito' | 'fallo';

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Auditoría</h1><p>Últimos 50 eventos registrados por el interceptor y el aspecto de auditoría (guardado asíncrono en el pool <span class="mono">audit-*</span>).</p></div>
        <button class="btn btn-outline" (click)="cargar()"><app-icon name="refresh" [size]="16" /> Actualizar</button>
      </div>

      <div class="grid grid-3">
        <div class="card kpi"><div class="kpi-icon tone-blue"><app-icon name="activity" /></div><div><div class="kpi-label">Eventos</div><div class="kpi-value">{{ logs().length }}</div></div></div>
        <div class="card kpi"><div class="kpi-icon tone-green"><app-icon name="check" /></div><div><div class="kpi-label">Exitosos</div><div class="kpi-value">{{ exitosos() }}</div></div></div>
        <div class="card kpi"><div class="kpi-icon tone-red"><app-icon name="alert" /></div><div><div class="kpi-label">Fallidos o denegados</div><div class="kpi-value">{{ logs().length - exitosos() }}</div></div></div>
      </div>

      <div class="card mt-16">
        <div class="card-header wrap">
          <div class="segmented">
            <button [class.active]="filtro() === 'todos'" (click)="filtro.set('todos')">Todos</button>
            <button [class.active]="filtro() === 'exito'" (click)="filtro.set('exito')">Éxito</button>
            <button [class.active]="filtro() === 'fallo'" (click)="filtro.set('fallo')">Fallos</button>
          </div>
          <div class="search"><app-icon name="search" [size]="16" /><input class="input" placeholder="Filtrar por usuario o acción…" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" /></div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Método</th><th>Acción</th><th>IP</th><th>HTTP</th><th>Resultado</th></tr></thead>
            <tbody>
              @for (l of filtrados(); track l.id) {
                <tr>
                  <td class="nowrap muted">{{ fechaHora(l.timestamp) }}</td>
                  <td class="strong">{{ l.usuarioEmail }}</td>
                  <td><span class="badge plain" [class]="'badge plain ' + claseMetodo(l.metodoHttp)">{{ l.metodoHttp }}</span></td>
                  <td>{{ l.uriAccedida }}</td>
                  <td class="mono">{{ l.ipOrigen }}</td>
                  <td class="mono">{{ l.codigoEstadoHttp }}</td>
                  <td><span class="badge" [class]="'badge ' + (esExito(l) ? 'b-approved' : 'b-rejected')">{{ l.metadata }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="7"><div class="empty">Sin eventos para el filtro seleccionado.</div></td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .search { position: relative; width: 280px; max-width: 100%; }
    .search app-icon { position: absolute; left: 11px; top: 11px; color: var(--text-3); }
    .search .input { padding-left: 34px; height: 38px; }
    .nowrap { white-space: nowrap; }
  `],
})
export class AuditoriaComponent implements OnInit {
  private readonly api = inject(SolicitudService);
  readonly logs = signal<AuditoriaLog[]>([]);
  readonly filtro = signal<FiltroResultado>('todos');
  readonly busqueda = signal('');
  readonly fechaHora = fechaHora;

  readonly exitosos = computed(() => this.logs().filter(l => this.esExito(l)).length);
  readonly filtrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.logs().filter(l =>
      (this.filtro() === 'todos' || (this.filtro() === 'exito') === this.esExito(l)) &&
      (!q || l.usuarioEmail.toLowerCase().includes(q) || l.uriAccedida.toLowerCase().includes(q)));
  });

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.api.obtenerLogsAuditoria().subscribe(data => this.logs.set(data));
  }

  esExito(l: AuditoriaLog): boolean {
    return (l.metadata ?? '').toUpperCase().startsWith('EXITO');
  }

  claseMetodo(m: string): string {
    return m === 'GET' ? 'b-info' : m === 'POST' ? 'b-approved' : m === 'DELETE' ? 'b-rejected' : 'b-pending';
  }
}
