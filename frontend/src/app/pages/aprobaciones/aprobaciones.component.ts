import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { ToastService } from '../../core/ui/toast.service';
import { Solicitud } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { ESTADOS, fecha, haceCuanto, iconoTipo, mensajeError } from '../../shared/formato';

@Component({
  selector: 'app-aprobaciones',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Aprobaciones</h1><p>Revisa y resuelve las solicitudes asignadas a ti.</p></div>
        <div class="row">
          @if (auth.esAdmin()) {
            <div class="segmented">
              <button [class.active]="vista() === 'bandeja'" (click)="cambiarVista('bandeja')">Mi bandeja</button>
              <button [class.active]="vista() === 'todas'" (click)="cambiarVista('todas')">Toda la empresa</button>
            </div>
          }
          <button class="btn btn-outline" (click)="cargar()"><app-icon name="refresh" [size]="16" /> Actualizar</button>
        </div>
      </div>

      @if (cargando()) {
        <div class="grid grid-2">@for (i of [1,2]; track i) { <div class="card skeleton" style="height:180px"></div> }</div>
      } @else if (vista() === 'bandeja') {
        @if (pendientes().length === 0) {
          <div class="card empty"><div class="empty-icon"><app-icon name="check" /></div><h4>¡Bandeja al día!</h4><p>No tienes solicitudes pendientes de aprobación.</p></div>
        } @else {
          <div class="grid grid-2">
            @for (s of pendientes(); track s.id) {
              <div class="card sol">
                <div class="sol-head">
                  <div class="avatar">{{ iniciales(s.empleadoNombre) }}</div>
                  <div class="grow"><div class="cell-main">{{ s.empleadoNombre }}</div><div class="cell-sub">{{ s.empleadoEmail }}</div></div>
                  <span class="muted small">{{ haceCuanto(s.fechaCreacion) }}</span>
                </div>
                <div class="sol-body">
                  <div class="row"><span class="t-ico"><app-icon [name]="icono(s.tipoSolicitudCodigo)" [size]="16" /></span><b>{{ s.tipoSolicitudNombre }}</b><span class="badge b-pending">Pendiente</span></div>
                  <div class="facts">
                    <div><span>Desde</span>{{ fecha(s.fechaInicio) }}</div>
                    <div><span>Hasta</span>{{ fecha(s.fechaFin) }}</div>
                    <div><span>Días</span>{{ s.diasSolicitados }}</div>
                    @if (s.montoReembolso) { <div><span>Monto</span>\${{ s.montoReembolso }}</div> }
                  </div>
                  <p class="motivo">“{{ s.motivo }}”</p>
                </div>
                <div class="sol-actions">
                  <button class="btn btn-danger-outline btn-sm" (click)="abrir(s, false)"><app-icon name="x" [size]="14" /> Rechazar</button>
                  <button class="btn btn-success btn-sm" (click)="abrir(s, true)"><app-icon name="check" [size]="14" /> Aprobar</button>
                </div>
              </div>
            }
          </div>
        }
      } @else {
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>#</th><th>Colaborador</th><th>Trámite</th><th>Periodo</th><th>Días</th><th>Aprobador</th><th>Estado</th></tr></thead>
              <tbody>
                @for (s of todas(); track s.id) {
                  <tr>
                    <td class="mono">{{ s.id }}</td>
                    <td><div class="cell-main">{{ s.empleadoNombre }}</div><div class="cell-sub">{{ s.empleadoEmail }}</div></td>
                    <td>{{ s.tipoSolicitudNombre }}</td>
                    <td>{{ fecha(s.fechaInicio) }}</td>
                    <td>{{ s.diasSolicitados }}</td>
                    <td class="muted">{{ s.aprobadorNombre ?? '—' }}</td>
                    <td><span class="badge" [class]="'badge ' + estados[s.estado].clase">{{ estados[s.estado].texto }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="7"><div class="empty">No hay solicitudes registradas.</div></td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>

    @if (decidiendo(); as d) {
      <div class="modal-backdrop" (click)="decidiendo.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ aprobar() ? 'Aprobar' : 'Rechazar' }} solicitud #{{ d.id }}</h3>
            <button class="btn btn-ghost btn-icon" (click)="decidiendo.set(null)"><app-icon name="x" /></button>
          </div>
          <div class="modal-body">
            <p>{{ d.empleadoNombre }} solicita <b>{{ d.diasSolicitados }} día(s)</b> de <b>{{ d.tipoSolicitudNombre }}</b>.</p>
            @if (aprobar() && d.tipoSolicitudCodigo === 'VACACIONES') {
              <div class="callout info mt-12"><app-icon name="info" [size]="16" /> Al aprobar se descontarán {{ d.diasSolicitados }} días del saldo del colaborador.</div>
            }
            <div class="field mt-16">
              <label>Observación {{ aprobar() ? '(opcional)' : '(obligatoria)' }}</label>
              <textarea class="textarea" [(ngModel)]="observacion" [placeholder]="aprobar() ? 'Ej.: Aprobado, que disfrutes tus vacaciones.' : 'Explica el motivo del rechazo'"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" (click)="decidiendo.set(null)">Cancelar</button>
            <button class="btn" [class]="aprobar() ? 'btn btn-success' : 'btn btn-danger'" (click)="confirmar()" [disabled]="enviando() || (!aprobar() && !observacion.trim())">
              @if (enviando()) { <span class="spinner"></span> } Confirmar {{ aprobar() ? 'aprobación' : 'rechazo' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .sol { display: flex; flex-direction: column; }
    .sol-head { display: flex; align-items: center; gap: 12px; padding: 16px 18px; border-bottom: 1px solid var(--border); }
    .grow { flex: 1; min-width: 0; }
    .sol-body { padding: 16px 18px; flex: 1; }
    .sol-body .badge { margin-left: auto; }
    .t-ico { width: 30px; height: 30px; border-radius: 8px; background: var(--primary-50); color: var(--primary); display: grid; place-items: center; }
    .facts { display: flex; gap: 20px; flex-wrap: wrap; margin-top: 14px; font-weight: 600; }
    .facts span { display: block; font-size: 11.5px; color: var(--text-3); font-weight: 500; }
    .motivo { margin-top: 12px; color: var(--text-2); font-style: italic; background: var(--surface-2); padding: 10px 12px; border-radius: 8px; }
    .sol-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px; border-top: 1px solid var(--border); background: var(--surface-2); border-radius: 0 0 var(--radius) var(--radius); }
  `],
})
export class AprobacionesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(SolicitudService);
  private readonly toast = inject(ToastService);

  readonly vista = signal<'bandeja' | 'todas'>('bandeja');
  readonly cargando = signal(true);
  readonly pendientes = signal<Solicitud[]>([]);
  readonly todas = signal<Solicitud[]>([]);
  readonly decidiendo = signal<Solicitud | null>(null);
  readonly aprobar = signal(true);
  readonly enviando = signal(false);
  observacion = '';

  readonly estados = ESTADOS;
  readonly fecha = fecha;
  readonly haceCuanto = haceCuanto;
  readonly icono = iconoTipo;

  ngOnInit(): void { this.cargar(); }

  cambiarVista(v: 'bandeja' | 'todas'): void {
    this.vista.set(v);
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    const fuente = this.vista() === 'bandeja' ? this.api.obtenerPendientesAprobacion() : this.api.obtenerTodas();
    fuente.subscribe({
      next: data => {
        (this.vista() === 'bandeja' ? this.pendientes : this.todas).set(data);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  abrir(s: Solicitud, aprobar: boolean): void {
    this.aprobar.set(aprobar);
    this.observacion = '';
    this.decidiendo.set(s);
  }

  confirmar(): void {
    const s = this.decidiendo();
    if (!s) return;
    this.enviando.set(true);
    const observacion = this.observacion.trim() || (this.aprobar() ? 'Aprobado.' : '');
    this.api.tomarDecision(s.id, { aprobada: this.aprobar(), observacion }).subscribe({
      next: () => {
        this.toast.exito(this.aprobar() ? 'Solicitud aprobada' : 'Solicitud rechazada', `Se notificó a ${s.empleadoNombre}.`);
        this.pendientes.update(lista => lista.filter(x => x.id !== s.id));
        this.decidiendo.set(null);
        this.enviando.set(false);
      },
      error: err => {
        this.enviando.set(false);
        this.toast.error('No se pudo registrar la decisión', mensajeError(err, 'Inténtalo nuevamente.'));
      },
    });
  }

  iniciales(nombre: string): string {
    return nombre.replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }
}
