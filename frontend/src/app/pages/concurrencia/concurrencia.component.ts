import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { concatMap, from, toArray } from 'rxjs';
import { AdminService } from '../../core/api/admin.service';
import { ToastService } from '../../core/ui/toast.service';
import { BenchmarkResult, ModoEjecucion, MonitorEstado } from '../../core/models/models';
import { IconComponent } from '../../shared/icon.component';

interface InfoModo {
  modo: ModoEjecucion;
  titulo: string;
  icono: string;
  color: string;
  fondo: string;
  definicion: string;
  analogia: string;
  proyecto: string;
}

const MODOS: InfoModo[] = [
  {
    modo: 'BLOQUEANTE', titulo: 'Bloqueante', icono: 'lock', color: '#d0342c', fondo: '#fdecea',
    definicion: 'El hilo que atiende la petición se queda congelado esperando la respuesta de la E/S (BD, red, IA).',
    analogia: 'Un mesero toma el pedido y se queda parado en la cocina hasta que el plato esté listo.',
    proyecto: 'Así funcionaba /api/ia/chat antes: el hilo http-nio esperaba de 3 a 8 s a la IA.',
  },
  {
    modo: 'ASINCRONO', titulo: 'Asíncrono', icono: 'layers', color: '#1f5eff', fondo: '#eef3ff',
    definicion: 'El hilo HTTP delega el trabajo a otro pool (CompletableFuture) y queda libre; otro hilo es el que espera.',
    analogia: 'El mesero entrega la comanda a un ayudante que espera el plato, y vuelve a atender mesas.',
    proyecto: 'Es la solución implementada: IaConsultaService envía la consulta al pool aislado ia-* (Bulkhead).',
  },
  {
    modo: 'NO_BLOQUEANTE', titulo: 'No bloqueante', icono: 'zap', color: '#0f9d63', fondo: '#e7f7ef',
    definicion: 'Ningún hilo espera: se registra un callback que completa la respuesta cuando termina la E/S.',
    analogia: 'La cocina toca un timbre cuando el plato está listo; nadie se queda esperando.',
    proyecto: 'Es el modelo de Spring WebFlux / Netty. Se descartó porque obliga a reemplazar JPA por R2DBC.',
  },
];

@Component({
  selector: 'app-concurrencia',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <div class="eyebrow">Programación avanzada · Concurrencia</div>
          <h1>Laboratorio: bloqueante vs. asíncrono vs. no bloqueante</h1>
          <p>Simula N peticiones simultáneas que esperan una operación lenta (como la IA) y compara cómo las atiende cada modelo, con datos medidos en el backend.</p>
        </div>
      </div>

      <!-- Conceptos -->
      <div class="grid grid-3">
        @for (m of modos; track m.modo) {
          <div class="card concepto" [style.--c]="m.color" [style.--f]="m.fondo">
            <div class="c-head"><span class="c-ico"><app-icon [name]="m.icono" [size]="18" /></span><h3>{{ m.titulo }}</h3></div>
            <p>{{ m.definicion }}</p>
            <div class="analogia"><app-icon name="info" [size]="14" /> {{ m.analogia }}</div>
            <div class="en-proyecto"><b>En este proyecto:</b> {{ m.proyecto }}</div>
          </div>
        }
      </div>

      <!-- Configuración -->
      <div class="card mt-16">
        <div class="card-header"><div><h3>Escenario de carga</h3><div class="sub">Las peticiones llegan todas al mismo tiempo a un servidor con pocos hilos HTTP</div></div></div>
        <div class="card-body">
          <div class="grid grid-3">
            <div class="field">
              <label>Peticiones simultáneas: <b>{{ peticiones }}</b></label>
              <input type="range" min="4" max="60" step="1" [(ngModel)]="peticiones" />
              <span class="hint">Usuarios que consultan a la vez.</span>
            </div>
            <div class="field">
              <label>Latencia de la E/S: <b>{{ latencia }} ms</b></label>
              <input type="range" min="200" max="3000" step="100" [(ngModel)]="latencia" />
              <span class="hint">Lo que tarda la IA o la red en responder.</span>
            </div>
            <div class="field">
              <label>Hilos HTTP del servidor: <b>{{ hilos }}</b></label>
              <input type="range" min="1" max="16" step="1" [(ngModel)]="hilos" />
              <span class="hint">Tomcat trae 200; aquí se reduce para ver el efecto.</span>
            </div>
          </div>
          <div class="run-bar mt-16">
            <div class="teoria">
              <app-icon name="info" [size]="16" />
              <span>Teoría: en modo bloqueante se atienden {{ hilos }} a la vez → {{ tandas() }} tanda(s) × {{ latencia }} ms ≈ <b>{{ tandas() * latencia }} ms</b>. Asíncrono y no bloqueante ≈ <b>{{ latencia }} ms</b>.</span>
            </div>
            <button class="btn btn-primary" (click)="ejecutar()" [disabled]="corriendo()">
              @if (corriendo()) { <span class="spinner"></span> Ejecutando {{ progreso() }}… } @else { <app-icon name="play" [size]="16" /> Ejecutar comparación }
            </button>
          </div>
        </div>
      </div>

      @if (resultados().length) {
        <!-- Comparación -->
        <div class="grid grid-2 mt-16">
          <div class="card">
            <div class="card-header"><div><h3>Tiempo total para atender todas</h3><div class="sub">Menos es mejor</div></div></div>
            <div class="card-body">
              @for (r of resultados(); track r.modo) {
                <div class="cmp-row">
                  <div class="cmp-label"><span class="dot" [style.background]="info(r.modo).color"></span>{{ info(r.modo).titulo }}</div>
                  <div class="cmp-track"><div class="cmp-bar" [style.width.%]="r.duracionTotalMs / maxTotal() * 100" [style.background]="info(r.modo).color"></div></div>
                  <div class="cmp-val">{{ r.duracionTotalMs }} ms</div>
                </div>
              }
              @if (mejora(); as m) {
                <div class="callout info mt-16"><app-icon name="zap" [size]="16" /><span>El modelo asíncrono terminó <b>{{ m }}× más rápido</b> que el bloqueante con la misma cantidad de hilos HTTP.</span></div>
              }
            </div>
          </div>
          <div class="card">
            <div class="card-header"><div><h3>Métricas medidas</h3><div class="sub">Datos reales de la simulación en el backend</div></div></div>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Métrica</th>@for (r of resultados(); track r.modo) { <th [style.color]="info(r.modo).color">{{ info(r.modo).titulo }}</th> }</tr></thead>
                <tbody>
                  <tr><td>Peticiones por segundo</td>@for (r of resultados(); track r.modo) { <td class="strong">{{ r.peticionesPorSegundo }}</td> }</tr>
                  <tr><td>Espera promedio en cola</td>@for (r of resultados(); track r.modo) { <td>{{ r.esperaPromedioEnColaMs }} ms</td> }</tr>
                  <tr><td>Hilos HTTP ocupados (máx.)</td>@for (r of resultados(); track r.modo) { <td>{{ r.maxHilosHttpOcupados }} / {{ r.hilosServidor }}</td> }</tr>
                  <tr><td>Hilos bloqueados esperando (máx.)</td>@for (r of resultados(); track r.modo) { <td [class.danger]="r.maxHilosBloqueados > r.hilosServidor">{{ r.maxHilosBloqueados }}</td> }</tr>
                </tbody>
              </table>
            </div>
            <div class="card-body small muted">
              Observa: el <b>asíncrono</b> libera los hilos HTTP pero ocupa hilos del pool de trabajo; el <b>no bloqueante</b> no deja ningún hilo esperando.
            </div>
          </div>
        </div>

        <!-- Línea de tiempo -->
        <div class="card mt-16">
          <div class="card-header wrap">
            <div><h3>Línea de tiempo por petición</h3><div class="sub">Cada fila es una petición; el eje es el tiempo desde que llegaron todas</div></div>
            <div class="segmented">
              @for (r of resultados(); track r.modo) {
                <button [class.active]="seleccion() === r.modo" (click)="seleccion.set(r.modo)">{{ info(r.modo).titulo }}</button>
              }
            </div>
          </div>
          @if (seleccionado(); as s) {
            <div class="card-body">
              <div class="legend">
                <span><i class="sw cola"></i> En cola (sin hilo disponible)</span>
                <span><i class="sw http" [style.background]="info(s.modo).color"></i> Hilo HTTP ocupado</span>
                <span><i class="sw espera" [style.borderColor]="info(s.modo).color"></i> Esperando E/S fuera del hilo HTTP</span>
              </div>
              <div class="gantt">
                @for (d of s.detalle; track d.numero) {
                  <div class="g-row" [title]="'Petición ' + d.numero + ' · HTTP: ' + d.hiloHttp + ' · Espera: ' + d.hiloEspera + ' · ' + d.finMs + ' ms'">
                    <span class="g-n">#{{ d.numero }}</span>
                    <div class="g-track">
                      <div class="g-seg cola" [style.left.%]="0" [style.width.%]="pct(d.inicioMs, s)"></div>
                      <div class="g-seg http" [style.left.%]="pct(d.inicioMs, s)" [style.width.%]="anchoMin(d.liberaHttpMs - d.inicioMs, s)" [style.background]="info(s.modo).color"></div>
                      @if (d.finMs > d.liberaHttpMs) {
                        <div class="g-seg espera" [style.left.%]="pct(d.liberaHttpMs, s)" [style.width.%]="pct(d.finMs - d.liberaHttpMs, s)" [style.borderColor]="info(s.modo).color" [style.color]="info(s.modo).color"></div>
                      }
                    </div>
                    <span class="g-hilo mono">{{ d.hiloEspera }}</span>
                  </div>
                }
                <div class="g-axis"><span>0 ms</span><span>{{ (s.duracionTotalMs / 2).toFixed(0) }} ms</span><span>{{ s.duracionTotalMs }} ms</span></div>
              </div>
            </div>
          }
        </div>
      }

      <!-- Monitor en vivo -->
      <div class="card mt-16">
        <div class="card-header">
          <div><h3>Monitor en vivo de la aplicación</h3><div class="sub">Pools reales del backend (se actualiza cada 2 s). Haz preguntas al asistente y observa cómo cambia.</div></div>
          <a routerLink="/asistente" class="btn btn-outline btn-sm"><app-icon name="sparkles" [size]="14" /> Ir al asistente</a>
        </div>
        @if (monitor(); as mon) {
          <div class="card-body grid grid-4">
            @for (p of mon.pools; track p.nombre) {
              <div class="mon">
                <div class="row between"><span class="mono strong">{{ p.nombre }}</span><span class="badge plain" [class]="'badge plain ' + (p.activos > 0 ? 'b-approved' : 'b-neutral')">{{ p.activos > 0 ? 'trabajando' : 'en reposo' }}</span></div>
                <div class="muted small">{{ p.descripcion }}</div>
                <div class="mon-num">{{ p.activos }} <small>/ {{ p.maximo }} hilos activos</small></div>
                <div class="progress"><span [style.width.%]="p.activos / p.maximo * 100"></span></div>
                <div class="row between small muted mt-8"><span>En cola: {{ p.enCola }}</span><span>Completadas: {{ p.completadas }}</span></div>
              </div>
            }
            @for (m of mon.metricas; track m.nombre) {
              <div class="mon">
                <div class="row between"><span class="mono strong">{{ m.nombre }}</span><span class="badge b-violet plain">&#64;RegistrarTiempo</span></div>
                <div class="muted small">{{ m.descripcion }}</div>
                <div class="mon-num">{{ m.promedioMs }} <small>ms promedio</small></div>
                <div class="row between small muted"><span>Llamadas: {{ m.llamadas }}</span><span>Máx: {{ m.maximoMs }} ms</span></div>
                <div class="small muted">Con error/respaldo: {{ m.errores }}</div>
              </div>
            }
          </div>
          <div class="card-body jvm small muted"><app-icon name="cpu" [size]="14" /> Hilos vivos en la JVM: <b>{{ mon.hilosJvm }}</b> (pico {{ mon.hilosJvmPico }})</div>
        } @else {
          <div class="card-body"><div class="skeleton" style="height:120px"></div></div>
        }
      </div>
    </div>
  `,
  styles: [`
    .concepto { padding: 18px; display: flex; flex-direction: column; gap: 10px; border-top: 3px solid var(--c); }
    .c-head { display: flex; align-items: center; gap: 10px; }
    .c-ico { width: 34px; height: 34px; border-radius: 9px; background: var(--f); color: var(--c); display: grid; place-items: center; }
    .c-head h3 { font-size: 16px; }
    .concepto p { color: var(--text-2); }
    .analogia { display: flex; gap: 8px; align-items: flex-start; background: var(--f); color: var(--text-2); border-radius: 8px; padding: 8px 10px; font-size: 12.5px; }
    .analogia app-icon { color: var(--c); margin-top: 2px; }
    .en-proyecto { font-size: 12.5px; color: var(--text-3); border-top: 1px dashed var(--border); padding-top: 10px; }
    .run-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .teoria { display: flex; align-items: center; gap: 8px; color: var(--text-2); background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px 12px; }
    .cmp-row { display: grid; grid-template-columns: 130px 1fr 80px; align-items: center; gap: 12px; padding: 8px 0; }
    .cmp-label { display: flex; align-items: center; gap: 8px; font-weight: 600; }
    .dot { width: 10px; height: 10px; border-radius: 3px; }
    .cmp-track { height: 22px; background: var(--surface-2); border-radius: 6px; overflow: hidden; }
    .cmp-bar { height: 100%; border-radius: 6px; transition: width .6s ease; }
    .cmp-val { text-align: right; font-weight: 700; font-family: var(--mono); font-size: 13px; }
    .danger { color: var(--danger); font-weight: 700; }
    .legend { display: flex; gap: 18px; flex-wrap: wrap; font-size: 12.5px; color: var(--text-2); margin-bottom: 14px; }
    .legend span { display: flex; align-items: center; gap: 6px; }
    .sw { display: inline-block; width: 18px; height: 10px; border-radius: 3px; }
    .sw.cola { background: repeating-linear-gradient(45deg, #dfe4ec, #dfe4ec 3px, #eef1f5 3px, #eef1f5 6px); }
    .sw.espera { border: 2px dashed; background: transparent; }
    .gantt { display: grid; gap: 3px; max-height: 480px; overflow-y: auto; padding-right: 4px; }
    .g-row { display: grid; grid-template-columns: 40px 1fr 150px; align-items: center; gap: 10px; }
    .g-n { font-size: 11px; color: var(--text-3); text-align: right; font-family: var(--mono); }
    .g-track { position: relative; height: 12px; background: #f7f8fb; border-radius: 3px; }
    .g-seg { position: absolute; top: 0; bottom: 0; border-radius: 3px; }
    .g-seg.cola { background: repeating-linear-gradient(45deg, #dfe4ec, #dfe4ec 3px, #eef1f5 3px, #eef1f5 6px); }
    .g-seg.http { min-width: 2px; }
    .g-seg.espera { border: 2px dashed; background: color-mix(in srgb, currentColor 10%, transparent); box-sizing: border-box; }
    .g-hilo { font-size: 11px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .g-axis { display: flex; justify-content: space-between; margin: 6px 160px 0 50px; font-size: 11px; color: var(--text-3); font-family: var(--mono); }
    .mon { border: 1px solid var(--border); border-radius: 10px; padding: 14px; display: grid; gap: 6px; }
    .mon-num { font-size: 22px; font-weight: 700; }
    .mon-num small { font-size: 12px; color: var(--text-3); font-weight: 500; }
    .jvm { border-top: 1px solid var(--border); display: flex; align-items: center; gap: 8px; padding-top: 12px; }
    @media (max-width: 760px) { .g-row { grid-template-columns: 34px 1fr; } .g-hilo { display: none; } .g-axis { margin-right: 0; } .cmp-row { grid-template-columns: 100px 1fr 70px; } }
  `],
})
export class ConcurrenciaComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  private temporizador?: ReturnType<typeof setInterval>;

  readonly modos = MODOS;
  peticiones = 20;
  latencia = 1000;
  hilos = 4;

  readonly corriendo = signal(false);
  readonly progreso = signal('');
  readonly resultados = signal<BenchmarkResult[]>([]);
  readonly seleccion = signal<ModoEjecucion>('BLOQUEANTE');
  readonly monitor = signal<MonitorEstado | null>(null);

  readonly seleccionado = computed(() => this.resultados().find(r => r.modo === this.seleccion()) ?? null);
  readonly maxTotal = computed(() => Math.max(1, ...this.resultados().map(r => r.duracionTotalMs)));
  readonly mejora = computed(() => {
    const b = this.resultados().find(r => r.modo === 'BLOQUEANTE');
    const a = this.resultados().find(r => r.modo === 'ASINCRONO');
    if (!b || !a || a.duracionTotalMs === 0) return null;
    const x = b.duracionTotalMs / a.duracionTotalMs;
    return x >= 1.2 ? x.toFixed(1) : null;
  });

  ngOnInit(): void {
    this.refrescarMonitor();
    this.temporizador = setInterval(() => this.refrescarMonitor(), 2000);
  }

  ngOnDestroy(): void {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  tandas(): number {
    return Math.ceil(this.peticiones / this.hilos);
  }

  info(modo: ModoEjecucion): InfoModo {
    return MODOS.find(m => m.modo === modo) ?? MODOS[0];
  }

  pct(ms: number, r: BenchmarkResult): number {
    return Math.max(0, (ms / Math.max(1, r.duracionTotalMs)) * 100);
  }

  anchoMin(ms: number, r: BenchmarkResult): number {
    return Math.max(0.6, this.pct(ms, r));
  }

  /** Corre los tres modos uno tras otro (concatMap) para que no compitan por CPU entre sí. */
  ejecutar(): void {
    this.corriendo.set(true);
    const base = { peticiones: this.peticiones, latenciaMs: this.latencia, hilosServidor: this.hilos };
    let n = 0;
    from(MODOS).pipe(
      concatMap(m => {
        this.progreso.set(`${++n}/3 · ${m.titulo}`);
        return this.api.benchmark({ ...base, modo: m.modo });
      }),
      toArray(),
    ).subscribe({
      next: res => {
        this.resultados.set(res);
        this.seleccion.set('BLOQUEANTE');
        this.corriendo.set(false);
      },
      error: () => {
        this.corriendo.set(false);
        this.toast.error('La simulación falló', 'Revisa que el backend esté en ejecución.');
      },
    });
  }

  private refrescarMonitor(): void {
    this.api.monitor().subscribe({ next: m => this.monitor.set(m), error: () => undefined });
  }
}
