import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { EstadoSolicitud, Solicitud } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { ESTADOS, fecha, fechaHora, iconoTipo } from '../../shared/formato';

type Filtro = 'TODAS' | EstadoSolicitud;

@Component({
  selector: 'app-mis-solicitudes',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Mis solicitudes</h1><p>Historial y seguimiento de tus trámites de Talento Humano.</p></div>
        <a routerLink="/solicitudes/nueva" class="btn btn-primary"><app-icon name="plus" [size]="16" /> Nueva solicitud</a>
      </div>

      <div class="card">
        <div class="card-header wrap">
          <div class="segmented">
            @for (f of filtros; track f.valor) {
              <button [class.active]="filtro() === f.valor" (click)="filtro.set(f.valor)">{{ f.texto }} <span class="cnt">{{ contar(f.valor) }}</span></button>
            }
          </div>
          <div class="search">
            <app-icon name="search" [size]="16" />
            <input class="input" placeholder="Buscar por motivo o tipo…" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" />
          </div>
        </div>

        @if (cargando()) {
          <div class="card-body">@for (i of [1,2,3]; track i) { <div class="skeleton" style="height:48px;margin-bottom:10px"></div> }</div>
        } @else if (filtradas().length === 0) {
          <div class="empty"><div class="empty-icon"><app-icon name="file" /></div><h4>No hay solicitudes para mostrar</h4><p>Cambia el filtro o radica una nueva solicitud.</p></div>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Trámite</th><th>Periodo</th><th>Días</th><th>Aprobador</th><th>Estado</th><th></th></tr></thead>
              <tbody>
                @for (s of filtradas(); track s.id) {
                  <tr class="clickable" (click)="detalle.set(s)">
                    <td><div class="row"><span class="t-ico"><app-icon [name]="icono(s.tipoSolicitudCodigo)" [size]="16" /></span><div><div class="cell-main">{{ s.tipoSolicitudNombre }}</div><div class="cell-sub">#{{ s.id }} · {{ s.motivo }}</div></div></div></td>
                    <td>{{ fecha(s.fechaInicio) }}{{ s.fechaFin ? ' → ' + fecha(s.fechaFin) : '' }}</td>
                    <td>{{ s.diasSolicitados }}</td>
                    <td class="muted">{{ s.aprobadorNombre ?? '—' }}</td>
                    <td><span class="badge" [class]="'badge ' + estados[s.estado].clase">{{ estados[s.estado].texto }}</span></td>
                    <td><app-icon name="chevron" [size]="16" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>

    @if (detalle(); as d) {
      <div class="modal-backdrop" (click)="detalle.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Solicitud #{{ d.id }} · {{ d.tipoSolicitudNombre }}</h3>
            <button class="btn btn-ghost btn-icon" (click)="detalle.set(null)"><app-icon name="x" /></button>
          </div>
          <div class="modal-body">
            <div class="timeline">
              <div class="step done"><span></span><div><b>Radicada</b><div class="muted small">{{ fechaHora(d.fechaCreacion) }}</div></div></div>
              <div class="step" [class.done]="d.estado !== 'PENDIENTE'" [class.current]="d.estado === 'PENDIENTE'"><span></span><div><b>En revisión</b><div class="muted small">{{ d.aprobadorNombre ?? 'Sin asignar' }}</div></div></div>
              <div class="step" [class.done]="d.estado !== 'PENDIENTE'" [class.rejected]="d.estado === 'RECHAZADA'"><span></span><div><b>{{ d.estado === 'RECHAZADA' ? 'Rechazada' : d.estado === 'PENDIENTE' ? 'Decisión' : 'Aprobada' }}</b><div class="muted small">{{ d.observacionAprobador ?? 'Pendiente de decisión' }}</div></div></div>
            </div>
            <div class="divider"></div>
            <div class="form-grid">
              <div><div class="muted small">Desde</div><div class="strong">{{ fecha(d.fechaInicio) }}</div></div>
              <div><div class="muted small">Hasta</div><div class="strong">{{ fecha(d.fechaFin) }}</div></div>
              <div><div class="muted small">Días solicitados</div><div class="strong">{{ d.diasSolicitados }}</div></div>
              <div><div class="muted small">Monto</div><div class="strong">{{ d.montoReembolso ? '$' + d.montoReembolso : '—' }}</div></div>
              <div class="full"><div class="muted small">Motivo</div><div>{{ d.motivo }}</div></div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .cnt { margin-left: 4px; font-size: 11px; color: var(--text-3); }
    .search { position: relative; width: 280px; max-width: 100%; }
    .search app-icon { position: absolute; left: 11px; top: 11px; color: var(--text-3); }
    .search .input { padding-left: 34px; height: 38px; }
    .clickable { cursor: pointer; }
    .t-ico { width: 32px; height: 32px; border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border); display: grid; place-items: center; color: var(--text-2); }
    .timeline { display: grid; gap: 16px; }
    .step { display: flex; gap: 12px; align-items: flex-start; }
    .step > span { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--border-strong); margin-top: 3px; flex-shrink: 0; background: #fff; }
    .step.done > span { background: var(--success); border-color: var(--success); }
    .step.current > span { border-color: var(--warning); box-shadow: 0 0 0 4px var(--warning-50); }
    .step.rejected > span { background: var(--danger); border-color: var(--danger); }
  `],
})
export class MisSolicitudesComponent implements OnInit {
  private readonly api = inject(SolicitudService);
  readonly cargando = signal(true);
  readonly solicitudes = signal<Solicitud[]>([]);
  readonly filtro = signal<Filtro>('TODAS');
  readonly busqueda = signal('');
  readonly detalle = signal<Solicitud | null>(null);
  readonly estados = ESTADOS;
  readonly fecha = fecha;
  readonly fechaHora = fechaHora;
  readonly icono = iconoTipo;

  readonly filtros: { valor: Filtro; texto: string }[] = [
    { valor: 'TODAS', texto: 'Todas' },
    { valor: 'PENDIENTE', texto: 'Pendientes' },
    { valor: 'APROBADA_JEFE', texto: 'Aprobadas' },
    { valor: 'RECHAZADA', texto: 'Rechazadas' },
  ];

  readonly filtradas = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.solicitudes().filter(s =>
      this.coincideFiltro(s, this.filtro()) &&
      (!q || s.motivo.toLowerCase().includes(q) || s.tipoSolicitudNombre.toLowerCase().includes(q)));
  });

  ngOnInit(): void {
    this.api.obtenerMisSolicitudes().subscribe({
      next: data => { this.solicitudes.set(data); this.cargando.set(false); },
      error: () => this.cargando.set(false),
    });
  }

  contar(f: Filtro): number {
    return this.solicitudes().filter(s => this.coincideFiltro(s, f)).length;
  }

  private coincideFiltro(s: Solicitud, f: Filtro): boolean {
    if (f === 'TODAS') return true;
    if (f === 'APROBADA_JEFE') return s.estado === 'APROBADA_JEFE' || s.estado === 'APROBADA_RRHH';
    return s.estado === f;
  }
}
