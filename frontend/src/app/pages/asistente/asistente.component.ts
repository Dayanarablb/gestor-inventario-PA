import { AfterViewChecked, Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { IaAssistantService } from '../../features/asistente-ia/ia-assistant.service';
import { ClasificacionResponse } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';

interface Mensaje {
  autor: 'usuario' | 'ia';
  html: string;
  hora: string;
  ms?: number;
  respaldo?: boolean;
}

const SUGERENCIAS = [
  '¿Cuántos días de vacaciones me quedan?',
  '¿Con cuánta anticipación debo pedir vacaciones?',
  '¿Qué necesito para justificar un permiso médico?',
  '¿Hasta qué día puedo entregar facturas de reembolso?',
];

@Component({
  selector: 'app-asistente',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Asistente virtual de RR.HH.</h1><p>Respuestas basadas en tu información real y en las políticas vigentes de la empresa (RAG).</p></div>
        <span class="badge b-violet plain"><app-icon name="cpu" [size]="14" /> LangChain4j · Gemini</span>
      </div>

      <div class="layout">
        <section class="card chat">
          <div class="chat-head">
            <div class="bot-avatar"><app-icon name="bot" [size]="20" /></div>
            <div><div class="strong">Asistente Talento360</div><div class="small" [class.online]="!pensando()">{{ pensando() ? 'Escribiendo…' : 'En línea' }}</div></div>
            <button class="btn btn-ghost btn-sm head-btn" (click)="limpiar()"><app-icon name="refresh" [size]="14" /> Nueva conversación</button>
          </div>

          <div class="msgs" #lista>
            @for (m of mensajes(); track $index) {
              <div class="msg" [class.mine]="m.autor === 'usuario'">
                @if (m.autor === 'ia') { <div class="mini-avatar"><app-icon name="sparkles" [size]="14" /></div> }
                <div class="bubble-wrap">
                  <div class="bubble" [class.fallback]="m.respaldo" [innerHTML]="m.html"></div>
                  <div class="meta">
                    {{ m.hora }}
                    @if (m.ms !== undefined) { · {{ (m.ms / 1000).toFixed(1) }} s }
                    @if (m.respaldo) { · <span class="warn-txt">respuesta de respaldo (IA no disponible)</span> }
                  </div>
                </div>
              </div>
            }
            @if (pensando()) {
              <div class="msg"><div class="mini-avatar"><app-icon name="sparkles" [size]="14" /></div><div class="bubble typing"><span></span><span></span><span></span></div></div>
            }
          </div>

          @if (mensajes().length <= 1) {
            <div class="sugs">
              @for (s of sugerencias; track s) { <button class="sug" (click)="enviar(s)">{{ s }}</button> }
            </div>
          }

          <form class="composer" (ngSubmit)="enviar()">
            <input class="input" name="msg" [(ngModel)]="texto" placeholder="Escribe tu consulta sobre vacaciones, permisos o reembolsos…" [disabled]="pensando()" autocomplete="off" />
            <button class="btn btn-primary" type="submit" [disabled]="pensando() || !texto.trim()"><app-icon name="send" [size]="16" /></button>
          </form>
        </section>

        <aside class="side">
          <div class="card">
            <div class="card-header"><div><h3>¿Qué pasa al enviar una pregunta?</h3><div class="sub">Arquitectura asíncrona y no bloqueante</div></div></div>
            <div class="card-body flujo">
              <div class="paso"><span class="n">1</span><div><b>Tomcat libera el hilo HTTP</b><p>El endpoint devuelve un <code>CompletableFuture</code>; el hilo <code>http-nio</code> queda libre al instante.</p></div></div>
              <div class="paso"><span class="n">2</span><div><b>Pool aislado <code>ia-*</code></b><p>La consulta corre en un pool dedicado (patrón Bulkhead): login y solicitudes no se ven afectados.</p></div></div>
              <div class="paso"><span class="n">3</span><div><b>Contexto RAG desde PostgreSQL</b><p>Se leen tu saldo y las políticas activas y se inyectan en el prompt.</p></div></div>
              <div class="paso"><span class="n">4</span><div><b>Aspectos AOP</b><p><code>&#64;RegistrarTiempo</code> mide, <code>&#64;ResilienteIA</code> aplica timeout, reintento y respaldo, y <code>&#64;Auditable</code> registra en segundo plano.</p></div></div>
              @if (ultimoMs() !== null) {
                <div class="stat"><app-icon name="clock" [size]="16" /> Última respuesta: <b>{{ ((ultimoMs() ?? 0) / 1000).toFixed(2) }} s</b></div>
              }
            </div>
          </div>

          <div class="card mt-16">
            <div class="card-header"><div><h3>Clasificador de trámites</h3><div class="sub">Convierte texto libre en un trámite tipificado</div></div></div>
            <div class="card-body">
              <textarea class="textarea" rows="3" [(ngModel)]="textoClasificar" placeholder="Ej.: Necesito una constancia de trabajo para el banco"></textarea>
              <button class="btn btn-dark w100 mt-12" (click)="clasificar()" [disabled]="clasificando() || !textoClasificar.trim()">
                @if (clasificando()) { <span class="spinner"></span> } @else { <app-icon name="sparkles" [size]="16" /> } Clasificar
              </button>
              @if (clasificacion(); as c) {
                <div class="clasif mt-12">
                  <div class="c-row"><span>Tipo</span><b>{{ c.tipoSolicitud }}</b></div>
                  <div class="c-row"><span>Urgencia</span><span class="badge plain" [class]="'badge plain ' + (c.nivelUrgencia === 'ALTA' ? 'b-rejected' : c.nivelUrgencia === 'MEDIA' ? 'b-pending' : 'b-neutral')">{{ c.nivelUrgencia }}</span></div>
                  <div class="c-row"><span>Responsable</span><b>{{ c.responsableAsignado }}</b></div>
                  <p class="small muted mt-8">{{ c.justificacionBreve }}</p>
                </div>
              }
            </div>
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 16px; align-items: start; }
    .chat { display: flex; flex-direction: column; height: calc(100vh - 190px); min-height: 520px; }
    .chat-head { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--border); }
    .chat-head .small { color: var(--text-3); }
    .chat-head .online { color: var(--success); }
    .head-btn { margin-left: auto; }
    .bot-avatar { width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, var(--violet), var(--primary)); color: #fff; display: grid; place-items: center; }
    .msgs { flex: 1; overflow-y: auto; padding: 20px 18px; display: flex; flex-direction: column; gap: 14px; background: linear-gradient(180deg, #fbfcfe, #f6f8fb); }
    .msg { display: flex; gap: 10px; align-items: flex-end; max-width: 82%; }
    .msg.mine { margin-left: auto; flex-direction: row-reverse; }
    .mini-avatar { width: 28px; height: 28px; border-radius: 8px; background: var(--violet-50); color: var(--violet); display: grid; place-items: center; flex-shrink: 0; }
    .bubble { background: #fff; border: 1px solid var(--border); padding: 11px 14px; border-radius: 14px 14px 14px 4px; box-shadow: var(--shadow-sm); line-height: 1.55; }
    .mine .bubble { background: var(--primary); color: #fff; border-color: var(--primary); border-radius: 14px 14px 4px 14px; }
    .bubble.fallback { background: var(--warning-50); border-color: #f5dca5; }
    .meta { font-size: 11px; color: var(--text-3); margin-top: 4px; padding: 0 4px; }
    .mine .meta { text-align: right; }
    .warn-txt { color: var(--warning); font-weight: 600; }
    .typing { display: flex; gap: 4px; padding: 14px 16px; }
    .typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--text-3); animation: blink 1.2s infinite ease-in-out; }
    .typing span:nth-child(2) { animation-delay: .15s; } .typing span:nth-child(3) { animation-delay: .3s; }
    @keyframes blink { 0%, 80%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
    .sugs { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 18px 12px; background: #f6f8fb; }
    .sug { border: 1px solid var(--border-strong); background: #fff; border-radius: 99px; padding: 7px 12px; font-size: 12.5px; cursor: pointer; color: var(--text-2); }
    .sug:hover { border-color: var(--primary); color: var(--primary); }
    .composer { display: flex; gap: 8px; padding: 14px 18px; border-top: 1px solid var(--border); }
    .composer .input { height: 44px; }
    .composer .btn { height: 44px; width: 48px; padding: 0; }
    .flujo { display: grid; gap: 14px; }
    .paso { display: flex; gap: 12px; }
    .paso p { color: var(--text-3); font-size: 12.5px; margin-top: 2px; }
    .n { width: 24px; height: 24px; border-radius: 50%; background: var(--primary-50); color: var(--primary); font-weight: 700; font-size: 12px; display: grid; place-items: center; flex-shrink: 0; }
    code { font-family: var(--mono); font-size: 11.5px; background: var(--surface-2); border: 1px solid var(--border); padding: 0 4px; border-radius: 4px; }
    .stat { display: flex; align-items: center; gap: 8px; background: var(--success-50); color: var(--success); padding: 8px 12px; border-radius: 8px; font-size: 13px; }
    .w100 { width: 100%; }
    .clasif { border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    .c-row { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; font-size: 13px; }
    .c-row > span:first-child { color: var(--text-3); }
    @media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } .chat { height: 70vh; } }
  `],
})
export class AsistenteComponent implements AfterViewChecked {
  private readonly ia = inject(IaAssistantService);
  private readonly auth = inject(AuthService);
  @ViewChild('lista') private lista?: ElementRef<HTMLDivElement>;

  readonly sugerencias = SUGERENCIAS;
  readonly pensando = signal(false);
  readonly clasificando = signal(false);
  readonly ultimoMs = signal<number | null>(null);
  readonly clasificacion = signal<ClasificacionResponse | null>(null);
  readonly mensajes = signal<Mensaje[]>([this.bienvenida()]);
  private debeBajar = false;
  texto = '';
  textoClasificar = '';

  readonly nombre = computed(() => (this.auth.currentUser()?.nombreCompleto ?? '').split(' ')[0]);

  ngAfterViewChecked(): void {
    if (this.debeBajar && this.lista) {
      this.lista.nativeElement.scrollTop = this.lista.nativeElement.scrollHeight;
      this.debeBajar = false;
    }
  }

  enviar(textoDirecto?: string): void {
    const pregunta = (textoDirecto ?? this.texto).trim();
    if (!pregunta || this.pensando()) return;
    this.texto = '';
    this.agregar({ autor: 'usuario', html: this.formatear(pregunta), hora: this.hora() });
    this.pensando.set(true);
    const inicio = performance.now();
    this.ia.chat(pregunta).subscribe({
      next: res => {
        const ms = Math.round(performance.now() - inicio);
        this.ultimoMs.set(ms);
        this.agregar({ autor: 'ia', html: this.formatear(res.respuesta), hora: this.hora(), ms, respaldo: !res.tieneContextoPoliticas });
        this.pensando.set(false);
      },
      error: () => {
        this.agregar({ autor: 'ia', html: 'No pude conectarme con el servidor. Inténtalo en unos segundos.', hora: this.hora(), respaldo: true });
        this.pensando.set(false);
      },
    });
  }

  clasificar(): void {
    this.clasificando.set(true);
    this.ia.clasificar(this.textoClasificar.trim()).subscribe({
      next: c => { this.clasificacion.set(c); this.clasificando.set(false); },
      error: () => this.clasificando.set(false),
    });
  }

  limpiar(): void {
    this.mensajes.set([this.bienvenida()]);
  }

  private agregar(m: Mensaje): void {
    this.mensajes.update(l => [...l, m]);
    this.debeBajar = true;
  }

  private bienvenida(): Mensaje {
    const nombre = (this.auth?.currentUser()?.nombreCompleto ?? '').split(' ')[0];
    return {
      autor: 'ia',
      html: `¡Hola${nombre ? ' ' + this.escapar(nombre) : ''}! Soy tu asistente de Talento Humano. Puedo consultar tu <b>saldo de vacaciones</b> y explicarte las <b>políticas</b> de permisos y reembolsos. ¿En qué te ayudo?`,
      hora: this.hora(),
    };
  }

  /** Markdown mínimo y seguro: escapa HTML, luego aplica negritas y saltos de línea. */
  private formatear(texto: string): string {
    return this.escapar(texto)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/^\s*[-*]\s+(.*)$/gm, '• $1')
      .replace(/\n/g, '<br>');
  }

  private escapar(t: string): string {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  private hora(): string {
    return new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  }
}
