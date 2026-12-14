import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/ui/toast.service';
import { IconComponent } from './shared/icon.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, IconComponent],
  template: `
    <router-outlet />

    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="'toast ' + t.tipo">
          <div class="t-icon">
            <app-icon [name]="t.tipo === 'exito' ? 'check' : t.tipo === 'error' ? 'alert' : 'info'" [size]="16" />
          </div>
          <div class="t-text">
            <div class="t-title">{{ t.titulo }}</div>
            @if (t.mensaje) { <div class="t-msg">{{ t.mensaje }}</div> }
          </div>
          <button class="t-close" (click)="toast.cerrar(t.id)" aria-label="Cerrar"><app-icon name="x" [size]="14" /></button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toasts { position: fixed; right: 20px; bottom: 20px; display: flex; flex-direction: column; gap: 10px; z-index: 100; width: min(380px, calc(100vw - 40px)); }
    .toast { display: flex; gap: 12px; align-items: flex-start; background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; box-shadow: var(--shadow-lg); animation: pop .2s ease; }
    .t-icon { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; flex-shrink: 0; }
    .exito .t-icon { background: var(--success-50); color: var(--success); }
    .error .t-icon { background: var(--danger-50); color: var(--danger); }
    .info .t-icon { background: var(--info-50); color: var(--info); }
    .t-text { flex: 1; min-width: 0; }
    .t-title { font-weight: 600; font-size: 13.5px; }
    .t-msg { color: var(--text-3); font-size: 12.5px; margin-top: 2px; }
    .t-close { border: 0; background: transparent; color: var(--text-3); cursor: pointer; padding: 2px; }
  `],
})
export class AppComponent {
  readonly toast = inject(ToastService);
}
