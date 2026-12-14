import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { SolicitudService } from '../../features/solicitudes/solicitud.service';
import { ToastService } from '../../core/ui/toast.service';
import { PoliticaEmpresa, PoliticaRequest } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';
import { fecha, mensajeError } from '../../shared/formato';

const ICONO_CATEGORIA: Record<string, string> = {
  VACACIONES: 'sun', PERMISOS: 'heart', REEMBOLSOS: 'dollar', SEGURIDAD: 'shield',
};

@Component({
  selector: 'app-politicas',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Políticas internas</h1><p>Normativa vigente de Talento Humano. El asistente IA responde con base en estas políticas.</p></div>
        <div class="row">
          <div class="search"><app-icon name="search" [size]="16" /><input class="input" placeholder="Buscar política…" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" /></div>
          @if (auth.esAdmin()) { <button class="btn btn-primary" (click)="nueva()"><app-icon name="plus" [size]="16" /> Nueva política</button> }
        </div>
      </div>

      @if (cargando()) {
        <div class="grid grid-3">@for (i of [1,2,3]; track i) { <div class="card skeleton" style="height:180px"></div> }</div>
      } @else {
        <div class="grid grid-3">
          @for (p of filtradas(); track p.id) {
            <article class="card pol" [class.inactiva]="!p.activo">
              <div class="pol-head">
                <span class="pol-ico"><app-icon [name]="icono(p.categoria)" [size]="18" /></span>
                <span class="badge b-neutral plain">{{ p.categoria }}</span>
                @if (!p.activo) { <span class="badge b-rejected plain">Inactiva</span> }
                <span class="ver">v{{ p.version }}</span>
              </div>
              <h3>{{ p.titulo }}</h3>
              <p class="contenido">{{ p.contenido }}</p>
              <div class="pol-foot">
                <span class="muted small">Actualizada {{ fecha(p.actualizadoEn ?? p.creadoEn) }}</span>
                @if (auth.esAdmin()) {
                  <div class="row">
                    <button class="btn btn-ghost btn-icon btn-sm" title="Editar" (click)="editar(p)"><app-icon name="edit" [size]="15" /></button>
                    <button class="btn btn-ghost btn-icon btn-sm danger" title="Eliminar" (click)="eliminar(p)"><app-icon name="trash" [size]="15" /></button>
                  </div>
                }
              </div>
            </article>
          } @empty {
            <div class="card empty span-all"><div class="empty-icon"><app-icon name="book" /></div><h4>No se encontraron políticas</h4></div>
          }
        </div>
      }
    </div>

    @if (formAbierto()) {
      <div class="modal-backdrop" (click)="formAbierto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editandoId() ? 'Editar política' : 'Nueva política' }}</h3>
            <button class="btn btn-ghost btn-icon" (click)="formAbierto.set(false)"><app-icon name="x" /></button>
          </div>
          <div class="modal-body">
            <div class="form-grid">
              <div class="field full"><label>Título</label><input class="input" [(ngModel)]="form.titulo" maxlength="150" /></div>
              <div class="field"><label>Categoría</label>
                <select class="select" [(ngModel)]="form.categoria">
                  @for (c of categorias; track c) { <option [value]="c">{{ c }}</option> }
                </select>
              </div>
              <div class="field"><label>Estado</label>
                <select class="select" [(ngModel)]="form.activo">
                  <option [ngValue]="true">Activa</option><option [ngValue]="false">Inactiva</option>
                </select>
              </div>
              <div class="field full"><label>Contenido</label><textarea class="textarea" rows="6" [(ngModel)]="form.contenido"></textarea><span class="hint">Mínimo 10 caracteres. El asistente IA usará este texto.</span></div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" (click)="formAbierto.set(false)">Cancelar</button>
            <button class="btn btn-primary" (click)="guardar()" [disabled]="guardando() || form.titulo.trim().length < 3 || form.contenido.trim().length < 10">
              @if (guardando()) { <span class="spinner"></span> } Guardar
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
    .pol { padding: 18px; display: flex; flex-direction: column; gap: 10px; }
    .pol.inactiva { opacity: .65; }
    .pol-head { display: flex; align-items: center; gap: 8px; }
    .pol-ico { width: 36px; height: 36px; border-radius: 10px; background: var(--primary-50); color: var(--primary); display: grid; place-items: center; }
    .ver { margin-left: auto; font-size: 11.5px; color: var(--text-3); font-family: var(--mono); }
    .pol h3 { font-size: 15px; }
    .contenido { color: var(--text-2); font-size: 13.5px; flex: 1; }
    .pol-foot { display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border); padding-top: 10px; }
    .danger { color: var(--danger); }
    .span-all { grid-column: 1 / -1; }
  `],
})
export class PoliticasComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(SolicitudService);
  private readonly toast = inject(ToastService);

  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly politicas = signal<PoliticaEmpresa[]>([]);
  readonly busqueda = signal('');
  readonly formAbierto = signal(false);
  readonly editandoId = signal<number | null>(null);
  readonly categorias = ['VACACIONES', 'PERMISOS', 'REEMBOLSOS', 'SEGURIDAD', 'GENERAL'];
  readonly fecha = fecha;
  form: PoliticaRequest = this.vacio();

  readonly filtradas = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.politicas().filter(p => !q || p.titulo.toLowerCase().includes(q) || p.contenido.toLowerCase().includes(q));
  });

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    const fuente = this.auth.esAdmin() ? this.api.obtenerTodasLasPoliticas() : this.api.obtenerPoliticas();
    fuente.subscribe({
      next: data => { this.politicas.set(data); this.cargando.set(false); },
      error: () => this.cargando.set(false),
    });
  }

  icono(categoria: string): string {
    return ICONO_CATEGORIA[categoria] ?? 'book';
  }

  nueva(): void {
    this.form = this.vacio();
    this.editandoId.set(null);
    this.formAbierto.set(true);
  }

  editar(p: PoliticaEmpresa): void {
    this.form = { titulo: p.titulo, categoria: p.categoria, contenido: p.contenido, activo: p.activo, version: p.version };
    this.editandoId.set(p.id);
    this.formAbierto.set(true);
  }

  guardar(): void {
    this.guardando.set(true);
    const id = this.editandoId();
    const op = id ? this.api.actualizarPolitica(id, this.form) : this.api.crearPolitica(this.form);
    op.subscribe({
      next: () => {
        this.toast.exito(id ? 'Política actualizada' : 'Política creada', 'El asistente IA ya la tiene en cuenta.');
        this.formAbierto.set(false);
        this.guardando.set(false);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.toast.error('No se pudo guardar', mensajeError(err, 'Revisa los datos.'));
      },
    });
  }

  eliminar(p: PoliticaEmpresa): void {
    if (!confirm(`¿Eliminar la política "${p.titulo}"? Esta acción no se puede deshacer.`)) return;
    this.api.eliminarPolitica(p.id).subscribe({
      next: () => {
        this.toast.exito('Política eliminada');
        this.politicas.update(l => l.filter(x => x.id !== p.id));
      },
      error: err => this.toast.error('No se pudo eliminar', mensajeError(err, 'Inténtalo nuevamente.')),
    });
  }

  private vacio(): PoliticaRequest {
    return { titulo: '', categoria: 'GENERAL', contenido: '', activo: true };
  }
}
