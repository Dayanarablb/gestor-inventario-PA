import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { IaAssistantService } from '../../features/asistente-ia/ia-assistant.service';
import { ToastService } from '../../core/ui/toast.service';
import { ClasificacionResponse } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { TIPOS_SOLICITUD, mensajeError } from '../../shared/formato';

@Component({
  selector: 'app-nueva-solicitud',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><a routerLink="/solicitudes" class="back">← Mis solicitudes</a><h1>Nueva solicitud</h1><p>Completa el formulario; tu aprobador recibirá una notificación al instante.</p></div>
      </div>

      <div class="layout">
        <div class="card">
          <div class="card-body">
            <div class="ia-box">
              <div class="row"><app-icon name="sparkles" [size]="18" /><b>¿No sabes qué trámite elegir?</b></div>
              <p class="muted small mt-8">Descríbelo con tus palabras y la IA lo clasificará por ti.</p>
              <div class="row mt-12">
                <input class="input" [(ngModel)]="textoIa" placeholder="Ej.: Me enfermé con gripe y el médico me dio dos días de reposo" (keyup.enter)="clasificar()" />
                <button class="btn btn-dark" (click)="clasificar()" [disabled]="clasificando() || !textoIa.trim()">
                  @if (clasificando()) { <span class="spinner"></span> } @else { <app-icon name="sparkles" [size]="16" /> } Clasificar
                </button>
              </div>
              @if (sugerencia(); as s) {
                <div class="sug mt-12">
                  <div class="row wrap">
                    <span class="badge b-violet plain">{{ s.tipoSolicitud }}</span>
                    <span class="badge plain" [class]="'badge plain ' + (s.nivelUrgencia === 'ALTA' ? 'b-rejected' : s.nivelUrgencia === 'MEDIA' ? 'b-pending' : 'b-neutral')">Urgencia {{ s.nivelUrgencia }}</span>
                    <span class="badge b-info plain">→ {{ s.responsableAsignado }}</span>
                  </div>
                  <p class="small mt-8">{{ s.justificacionBreve }}</p>
                </div>
              }
            </div>

            <h3 class="mt-24">1. Tipo de trámite</h3>
            <div class="tipos mt-12">
              @for (t of tipos; track t.codigo) {
                <button type="button" class="tipo" [class.sel]="tipo() === t.codigo" (click)="tipo.set(t.codigo)">
                  <span class="tipo-ico"><app-icon [name]="t.icono" [size]="20" /></span>
                  <span class="tipo-nom">{{ t.nombre }}</span>
                  <span class="tipo-desc">{{ t.descripcion }}</span>
                </button>
              }
            </div>

            <h3 class="mt-24">2. Detalles</h3>
            <div class="form-grid mt-12">
              <div class="field"><label>Fecha de inicio</label><input class="input" type="date" [(ngModel)]="fechaInicio" (ngModelChange)="recalcular()" /></div>
              <div class="field"><label>Fecha de fin</label><input class="input" type="date" [(ngModel)]="fechaFin" [min]="fechaInicio" (ngModelChange)="recalcular()" /></div>
              <div class="field"><label>Días solicitados</label><input class="input" type="number" min="1" [(ngModel)]="dias" /><span class="hint">Se calcula con días hábiles (lun–vie); puedes ajustarlo.</span></div>
              @if (tipo() === 'REEMBOLSO') {
                <div class="field"><label>Monto a reembolsar (USD)</label><input class="input" type="number" min="0" step="0.01" [(ngModel)]="monto" /></div>
              }
              <div class="field full"><label>Motivo</label><textarea class="textarea" [(ngModel)]="motivo" maxlength="500" placeholder="Describe brevemente el motivo de tu solicitud"></textarea><span class="hint">{{ motivo.length }}/500</span></div>
            </div>
          </div>
        </div>

        <aside class="card resumen">
          <div class="card-header"><h3>Resumen</h3></div>
          <div class="card-body">
            <div class="r-row"><span>Trámite</span><b>{{ nombreTipo() }}</b></div>
            <div class="r-row"><span>Días</span><b>{{ dias || '—' }}</b></div>
            @if (tipo() === 'VACACIONES') {
              <div class="r-row"><span>Saldo actual</span><b>{{ saldo() }}</b></div>
              <div class="r-row"><span>Saldo después</span><b [class.neg]="saldo() - (dias || 0) < 0">{{ saldo() - (dias || 0) }}</b></div>
              @if (saldo() - (dias || 0) < 0) {
                <div class="callout warn mt-12"><app-icon name="alert" [size]="16" /> No tienes saldo suficiente para esos días.</div>
              }
            }
            <div class="callout info mt-16"><app-icon name="info" [size]="16" /><span>Las vacaciones se radican con al menos 15 días de anticipación y requieren aprobación del jefe directo.</span></div>
            <button class="btn btn-primary w100 mt-16" (click)="enviar()" [disabled]="!valido() || enviando()">
              @if (enviando()) { <span class="spinner"></span> Enviando… } @else { <app-icon name="send" [size]="16" /> Radicar solicitud }
            </button>
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .back { font-size: 12.5px; font-weight: 600; display: inline-block; margin-bottom: 6px; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; }
    .ia-box { border: 1px dashed #c9bcf7; background: linear-gradient(180deg, #faf8ff, #fff); border-radius: 12px; padding: 16px; }
    .ia-box app-icon { color: var(--violet); }
    .sug { background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    h3 { font-size: 15px; }
    .tipos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .tipo { text-align: left; border: 1.5px solid var(--border); border-radius: 12px; padding: 14px; background: #fff; cursor: pointer; display: grid; grid-template-columns: auto 1fr; column-gap: 12px; row-gap: 2px; transition: border-color .15s, box-shadow .15s; }
    .tipo:hover { border-color: var(--border-strong); }
    .tipo.sel { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(31,94,255,.12); }
    .tipo-ico { grid-row: span 2; width: 40px; height: 40px; border-radius: 10px; background: var(--primary-50); color: var(--primary); display: grid; place-items: center; }
    .tipo-nom { font-weight: 600; }
    .tipo-desc { font-size: 12px; color: var(--text-3); }
    .resumen { position: sticky; top: 80px; }
    .r-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13.5px; }
    .r-row span { color: var(--text-3); }
    .neg { color: var(--danger); }
    .w100 { width: 100%; height: 42px; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .resumen { position: static; } }
    @media (max-width: 600px) { .tipos { grid-template-columns: 1fr; } }
  `],
})
export class NuevaSolicitudComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(SolicitudService);
  private readonly ia = inject(IaAssistantService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly tipos = TIPOS_SOLICITUD;
  readonly tipo = signal('VACACIONES');
  readonly clasificando = signal(false);
  readonly enviando = signal(false);
  readonly sugerencia = signal<ClasificacionResponse | null>(null);

  textoIa = '';
  fechaInicio = '';
  fechaFin = '';
  dias = 1;
  monto: number | null = null;
  motivo = '';

  readonly saldo = computed(() => this.auth.currentUser()?.diasVacacionesDisponibles ?? 0);
  readonly nombreTipo = computed(() => this.tipos.find(t => t.codigo === this.tipo())?.nombre ?? '—');

  valido(): boolean {
    return !!this.fechaInicio && this.dias >= 1 && this.motivo.trim().length >= 3 &&
      !(this.tipo() === 'VACACIONES' && this.saldo() - this.dias < 0);
  }

  recalcular(): void {
    if (!this.fechaInicio || !this.fechaFin) return;
    const ini = new Date(`${this.fechaInicio}T00:00:00`);
    const fin = new Date(`${this.fechaFin}T00:00:00`);
    if (fin < ini) return;
    let habiles = 0;
    for (const d = new Date(ini); d <= fin; d.setDate(d.getDate() + 1)) {
      if (d.getDay() !== 0 && d.getDay() !== 6) habiles++;
    }
    this.dias = Math.max(1, habiles);
  }

  clasificar(): void {
    const texto = this.textoIa.trim();
    if (!texto) return;
    this.clasificando.set(true);
    this.ia.clasificar(texto).subscribe({
      next: res => {
        this.sugerencia.set(res);
        if (this.tipos.some(t => t.codigo === res.tipoSolicitud)) this.tipo.set(res.tipoSolicitud);
        if (!this.motivo) this.motivo = texto;
        this.clasificando.set(false);
      },
      error: () => {
        this.clasificando.set(false);
        this.toast.error('No se pudo clasificar', 'Elige el tipo de trámite manualmente.');
      },
    });
  }

  enviar(): void {
    this.enviando.set(true);
    this.api.crearSolicitud({
      codigoTipoSolicitud: this.tipo(),
      fechaInicio: this.fechaInicio,
      fechaFin: this.fechaFin || undefined,
      diasSolicitados: this.dias,
      motivo: this.motivo.trim(),
      montoReembolso: this.tipo() === 'REEMBOLSO' && this.monto ? this.monto : undefined,
    }).subscribe({
      next: res => {
        this.toast.exito(`Solicitud #${res.id} radicada`, `Se notificó a ${res.aprobadorNombre ?? 'tu aprobador'}.`);
        this.router.navigate(['/solicitudes']);
      },
      error: err => {
        this.enviando.set(false);
        this.toast.error('No se pudo radicar', mensajeError(err, 'Revisa los datos e inténtalo nuevamente.'));
      },
    });
  }
}
