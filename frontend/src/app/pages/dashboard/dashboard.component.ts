import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AdminService } from '../../core/api/admin.service';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { ConteoPorClave, ResumenDashboard, Solicitud } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { ESTADOS, fecha, haceCuanto, iconoTipo } from '../../shared/formato';

interface Segmento { etiqueta: string; valor: number; color: string; dash: string; offset: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <div class="eyebrow">{{ saludo() }}</div>
          <h1>{{ nombre() }}</h1>
          <p>Este es el resumen de tu actividad en el portal de Talento Humano.</p>
        </div>
        <div class="row">
          <a routerLink="/asistente" class="btn btn-outline"><app-icon name="sparkles" [size]="16" /> Preguntar a la IA</a>
          <a routerLink="/solicitudes/nueva" class="btn btn-primary"><app-icon name="plus" [size]="16" /> Nueva solicitud</a>
        </div>
      </div>

      @if (cargando()) {
        <div class="grid grid-4">
          @for (i of [1,2,3,4]; track i) { <div class="card skeleton" style="height:104px"></div> }
        </div>
      } @else {
      @if (resumen(); as r) {
        <div class="grid grid-4">
          <div class="card kpi">
            <div class="kpi-icon tone-green"><app-icon name="sun" /></div>
            <div><div class="kpi-label">Días de vacaciones</div><div class="kpi-value">{{ r.diasDisponibles }}</div><div class="kpi-foot">hábiles disponibles</div></div>
          </div>
          <div class="card kpi">
            <div class="kpi-icon tone-amber"><app-icon name="hourglass" /></div>
            <div><div class="kpi-label">En revisión</div><div class="kpi-value">{{ conteo(r.misSolicitudes, 'PENDIENTE') }}</div><div class="kpi-foot">solicitudes pendientes</div></div>
          </div>
          <div class="card kpi">
            <div class="kpi-icon tone-blue"><app-icon name="check" /></div>
            <div><div class="kpi-label">Aprobadas</div><div class="kpi-value">{{ conteo(r.misSolicitudes, 'APROBADA_JEFE') + conteo(r.misSolicitudes, 'APROBADA_RRHH') }}</div><div class="kpi-foot">de {{ conteo(r.misSolicitudes, 'TOTAL') }} radicadas</div></div>
          </div>
          @if (auth.esAprobador()) {
            <a class="card kpi kpi-link" routerLink="/aprobaciones">
              <div class="kpi-icon tone-violet"><app-icon name="inbox" /></div>
              <div><div class="kpi-label">Por aprobar</div><div class="kpi-value">{{ r.pendientesPorAprobar ?? 0 }}</div><div class="kpi-foot">en tu bandeja →</div></div>
            </a>
          } @else {
            <div class="card kpi">
              <div class="kpi-icon tone-red"><app-icon name="x" /></div>
              <div><div class="kpi-label">Rechazadas</div><div class="kpi-value">{{ conteo(r.misSolicitudes, 'RECHAZADA') }}</div><div class="kpi-foot">revisa la observación</div></div>
            </div>
          }
        </div>

        @if (r.global; as g) {
          <div class="card mt-16 global">
            <div class="global-title"><app-icon name="layers" [size]="16" /> Vista de toda la empresa</div>
            <div class="global-stats">
              <div><span>{{ conteo(g.porEstado, 'TOTAL') }}</span> solicitudes</div>
              <div><span>{{ conteo(g.porEstado, 'PENDIENTE') }}</span> pendientes</div>
              <div><span>{{ g.totalUsuarios }}</span> colaboradores</div>
              <div><span>{{ g.eventosAuditoria }}</span> eventos auditados</div>
            </div>
          </div>
        }

        <div class="grid grid-3 mt-16">
          <div class="card">
            <div class="card-header"><div><h3>Estado de {{ r.global ? 'las solicitudes' : 'mis solicitudes' }}</h3><div class="sub">Distribución por estado</div></div></div>
            <div class="card-body donut-wrap">
              @if (totalDonut() === 0) {
                <div class="empty" style="padding:24px 0"><h4>Sin datos todavía</h4><p>Radica tu primera solicitud.</p></div>
              } @else {
                <svg viewBox="0 0 120 120" class="donut">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#eef1f5" stroke-width="14" />
                  @for (s of segmentos(); track s.etiqueta) {
                    <circle cx="60" cy="60" r="46" fill="none" [attr.stroke]="s.color" stroke-width="14"
                            [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset" transform="rotate(-90 60 60)" />
                  }
                  <text x="60" y="57" text-anchor="middle" class="d-num">{{ totalDonut() }}</text>
                  <text x="60" y="73" text-anchor="middle" class="d-lbl">total</text>
                </svg>
                <div class="legend">
                  @for (s of segmentos(); track s.etiqueta) {
                    <div class="legend-item"><span class="sw" [style.background]="s.color"></span>{{ s.etiqueta }}<b>{{ s.valor }}</b></div>
                  }
                </div>
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div><h3>Por tipo de trámite</h3><div class="sub">{{ r.global ? 'Toda la empresa' : 'Tus solicitudes' }}</div></div></div>
            <div class="card-body">
              @for (b of barrasTipo(); track b.etiqueta) {
                <div class="bar-row">
                  <div class="row between small"><span>{{ b.etiqueta }}</span><b>{{ b.valor }}</b></div>
                  <div class="progress mt-8"><span [style.width.%]="b.pct"></span></div>
                </div>
              } @empty {
                <div class="empty" style="padding:24px 0"><h4>Sin trámites</h4><p>Aquí verás cuántos radicas de cada tipo.</p></div>
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div><h3>Accesos rápidos</h3><div class="sub">Lo que más se usa</div></div></div>
            <div class="card-body quick">
              <a routerLink="/solicitudes/nueva" class="q"><span class="qi tone-green"><app-icon name="sun" [size]="18" /></span>Pedir vacaciones<app-icon name="chevron" [size]="16" /></a>
              <a routerLink="/asistente" class="q"><span class="qi tone-violet"><app-icon name="bot" [size]="18" /></span>Consultar al asistente IA<app-icon name="chevron" [size]="16" /></a>
              <a routerLink="/politicas" class="q"><span class="qi tone-sky"><app-icon name="book" [size]="18" /></span>Leer políticas internas<app-icon name="chevron" [size]="16" /></a>
              <a routerLink="/concurrencia" class="q"><span class="qi tone-amber"><app-icon name="zap" [size]="18" /></span>Laboratorio de concurrencia<app-icon name="chevron" [size]="16" /></a>
            </div>
          </div>
        </div>

        <div class="card mt-16">
          <div class="card-header">
            <div><h3>Actividad reciente</h3><div class="sub">Tus últimas solicitudes</div></div>
            <a routerLink="/solicitudes" class="btn btn-ghost btn-sm">Ver todas <app-icon name="chevron" [size]="14" /></a>
          </div>
          @if (recientes().length === 0) {
            <div class="empty"><div class="empty-icon"><app-icon name="file" /></div><h4>Aún no tienes solicitudes</h4><p>Cuando radiques una, verás aquí su estado.</p></div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Trámite</th><th>Fechas</th><th>Días</th><th>Estado</th><th>Radicada</th></tr></thead>
                <tbody>
                  @for (s of recientes(); track s.id) {
                    <tr>
                      <td><div class="row"><span class="t-ico"><app-icon [name]="icono(s.tipoSolicitudCodigo)" [size]="16" /></span><div><div class="cell-main">{{ s.tipoSolicitudNombre }}</div><div class="cell-sub">#{{ s.id }} · {{ s.motivo }}</div></div></div></td>
                      <td>{{ fecha(s.fechaInicio) }}{{ s.fechaFin ? ' → ' + fecha(s.fechaFin) : '' }}</td>
                      <td>{{ s.diasSolicitados }}</td>
                      <td><span class="badge" [class]="'badge ' + estados[s.estado].clase">{{ estados[s.estado].texto }}</span></td>
                      <td class="muted">{{ haceCuanto(s.fechaCreacion) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
      }
    </div>
  `,
  styles: [`
    .kpi-link { color: inherit; transition: border-color .15s, box-shadow .15s; }
    .kpi-link:hover { border-color: var(--violet); box-shadow: var(--shadow); }
    .global { padding: 14px 20px; display: flex; align-items: center; gap: 24px; flex-wrap: wrap; background: linear-gradient(90deg, var(--navy-800), var(--navy-700)); color: #c8d3e6; border: none; }
    .global-title { display: flex; gap: 8px; align-items: center; font-weight: 600; color: #fff; }
    .global-stats { display: flex; gap: 28px; flex-wrap: wrap; font-size: 13px; }
    .global-stats span { font-size: 18px; font-weight: 700; color: #fff; margin-right: 4px; }
    .donut-wrap { display: flex; align-items: center; gap: 20px; }
    .donut { width: 140px; height: 140px; flex-shrink: 0; }
    .donut circle { transition: stroke-dasharray .5s ease; }
    .d-num { font-size: 22px; font-weight: 700; fill: var(--text); }
    .d-lbl { font-size: 10px; fill: var(--text-3); }
    .legend { display: grid; gap: 8px; flex: 1; }
    .legend-item { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-2); }
    .legend-item b { margin-left: auto; color: var(--text); }
    .sw { width: 10px; height: 10px; border-radius: 3px; }
    .bar-row + .bar-row { margin-top: 14px; }
    .quick { display: grid; gap: 8px; }
    .q { display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: 10px; color: var(--text); font-weight: 500; border: 1px solid var(--border); transition: border-color .15s, background .15s; }
    .q:hover { border-color: var(--primary); background: var(--primary-50); }
    .q app-icon:last-child { margin-left: auto; color: var(--text-3); }
    .qi { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; }
    .t-ico { width: 32px; height: 32px; border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border); display: grid; place-items: center; color: var(--text-2); }
  `],
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly admin = inject(AdminService);
  private readonly solicitudes = inject(SolicitudService);

  readonly cargando = signal(true);
  readonly resumen = signal<ResumenDashboard | null>(null);
  readonly recientes = signal<Solicitud[]>([]);
  readonly estados = ESTADOS;
  readonly fecha = fecha;
  readonly haceCuanto = haceCuanto;
  readonly icono = iconoTipo;

  readonly nombre = computed(() => (this.auth.currentUser()?.nombreCompleto ?? '').replace(/\s*\(.*\)/, ''));
  readonly saludo = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  });

  private readonly fuenteEstados = computed<ConteoPorClave>(() => {
    const r = this.resumen();
    return r?.global?.porEstado ?? r?.misSolicitudes ?? {};
  });

  readonly totalDonut = computed(() => this.conteo(this.fuenteEstados(), 'TOTAL'));

  readonly segmentos = computed<Segmento[]>(() => {
    const c = this.fuenteEstados();
    const datos = [
      { etiqueta: 'Pendientes', valor: this.conteo(c, 'PENDIENTE'), color: '#e0a106' },
      { etiqueta: 'Aprobadas', valor: this.conteo(c, 'APROBADA_JEFE') + this.conteo(c, 'APROBADA_RRHH'), color: '#0f9d63' },
      { etiqueta: 'Rechazadas', valor: this.conteo(c, 'RECHAZADA'), color: '#d0342c' },
    ];
    const total = datos.reduce((a, d) => a + d.valor, 0) || 1;
    const circ = 2 * Math.PI * 46;
    let acumulado = 0;
    return datos.map(d => {
      const largo = (d.valor / total) * circ;
      const seg: Segmento = { ...d, dash: `${largo} ${circ - largo}`, offset: -acumulado };
      acumulado += largo;
      return seg;
    });
  });

  readonly barrasTipo = computed(() => {
    const r = this.resumen();
    const fuente = r?.global?.porTipo ?? r?.misSolicitudesPorTipo ?? {};
    const entradas = Object.entries(fuente);
    const max = Math.max(1, ...entradas.map(([, v]) => v));
    return entradas.map(([etiqueta, valor]) => ({ etiqueta, valor, pct: (valor / max) * 100 }));
  });

  ngOnInit(): void {
    forkJoin({ resumen: this.admin.resumen(), mias: this.solicitudes.obtenerMisSolicitudes() }).subscribe({
      next: ({ resumen, mias }) => {
        this.resumen.set(resumen);
        this.recientes.set(mias.slice(0, 5));
        this.auth.updateVacationDays(resumen.diasDisponibles);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  conteo(c: ConteoPorClave | undefined, clave: string): number {
    return c?.[clave] ?? 0;
  }
}
