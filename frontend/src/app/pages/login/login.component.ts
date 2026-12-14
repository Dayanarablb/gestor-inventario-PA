import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="login">
      <section class="hero">
        <div class="hero-brand">
          <div class="logo"><app-icon name="briefcase" [size]="22" /></div>
          <span>Talento<b>360</b></span>
        </div>
        <div class="hero-copy">
          <h1>Gestión del talento humano, simple y segura.</h1>
          <p>Radica vacaciones, permisos y reembolsos, sigue su aprobación en tiempo real y resuelve tus dudas con un asistente de IA conectado a las políticas de la empresa.</p>
          <ul>
            <li><app-icon name="shield" [size]="18" /> Autenticación JWT y control de acceso por roles</li>
            <li><app-icon name="sparkles" [size]="18" /> Asistente IA con RAG sobre tus datos reales</li>
            <li><app-icon name="zap" [size]="18" /> Backend asíncrono con resiliencia y auditoría por AOP</li>
          </ul>
        </div>
        <div class="hero-foot">ESPE · Programación Avanzada · Grupo 4</div>
      </section>

      <section class="panel">
        <form class="form" (ngSubmit)="ingresar()" #f="ngForm">
          <h2>Iniciar sesión</h2>
          <p class="muted">Usa tu correo corporativo para acceder al portal.</p>

          <div class="field mt-24">
            <label for="email">Correo electrónico</label>
            <div class="input-ico">
              <app-icon name="mail" [size]="16" />
              <input id="email" class="input" type="email" name="email" [(ngModel)]="email" required autocomplete="username" placeholder="nombre@empresa.com" />
            </div>
          </div>
          <div class="field mt-16">
            <label for="password">Contraseña</label>
            <div class="input-ico">
              <app-icon name="lock" [size]="16" />
              <input id="password" class="input" [type]="verClave() ? 'text' : 'password'" name="password" [(ngModel)]="password" required autocomplete="current-password" placeholder="••••••••" />
              <button type="button" class="ver" (click)="verClave.set(!verClave())">{{ verClave() ? 'Ocultar' : 'Ver' }}</button>
            </div>
          </div>

          @if (error()) {
            <div class="err mt-16"><app-icon name="alert" [size]="16" /> {{ error() }}</div>
          }

          <button class="btn btn-primary full mt-24" type="submit" [disabled]="cargando() || !f.valid">
            @if (cargando()) { <span class="spinner"></span> Verificando… } @else { Ingresar al portal }
          </button>

          <div class="demo">
            <div class="demo-title">Cuentas de demostración <span class="muted">(contraseña 123456)</span></div>
            <div class="demo-list">
              @for (c of cuentas; track c.email) {
                <button type="button" class="demo-item" (click)="usar(c.email)">
                  <span class="demo-rol" [class]="'demo-rol ' + c.tono">{{ c.rol }}</span>
                  <span class="demo-mail">{{ c.email }}</span>
                </button>
              }
            </div>
          </div>
        </form>
      </section>
    </div>
  `,
  styles: [`
    .login { min-height: 100vh; display: grid; grid-template-columns: 1.1fr 1fr; }
    .hero { background: radial-gradient(1200px 600px at -10% -10%, #2a5bd7 0%, transparent 60%), radial-gradient(900px 500px at 110% 110%, #6d4ae8 0%, transparent 55%), var(--navy-900); color: #dbe5f7; padding: 40px 56px; display: flex; flex-direction: column; }
    .hero-brand { display: flex; align-items: center; gap: 12px; font-size: 20px; color: #fff; }
    .hero-brand b { color: #8fb2ff; }
    .logo { width: 42px; height: 42px; border-radius: 12px; background: rgba(255,255,255,.12); display: grid; place-items: center; color: #fff; }
    .hero-copy { margin: auto 0; max-width: 520px; }
    .hero-copy h1 { color: #fff; font-size: 38px; line-height: 1.15; font-weight: 700; letter-spacing: -.02em; }
    .hero-copy p { margin-top: 16px; font-size: 15.5px; color: #b9c8e3; }
    .hero-copy ul { list-style: none; padding: 0; margin: 28px 0 0; display: grid; gap: 12px; }
    .hero-copy li { display: flex; gap: 10px; align-items: center; color: #e6edfa; }
    .hero-copy li app-icon { color: #8fb2ff; }
    .hero-foot { font-size: 12px; color: #7f92b4; }
    .panel { display: grid; place-items: center; padding: 32px; background: var(--surface); }
    .form { width: 100%; max-width: 380px; }
    .form h2 { font-size: 26px; }
    .input-ico { position: relative; }
    .input-ico app-icon { position: absolute; left: 12px; top: 12px; color: var(--text-3); }
    .input-ico .input { padding-left: 36px; height: 44px; }
    .ver { position: absolute; right: 8px; top: 8px; height: 28px; border: 0; background: var(--surface-2); color: var(--text-2); border-radius: 6px; padding: 0 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .full { width: 100%; height: 44px; font-size: 14px; }
    .err { display: flex; gap: 8px; align-items: center; background: var(--danger-50); color: var(--danger); border-radius: 8px; padding: 10px 12px; font-size: 13px; font-weight: 500; }
    .demo { margin-top: 28px; padding-top: 20px; border-top: 1px dashed var(--border-strong); }
    .demo-title { font-size: 12.5px; font-weight: 600; color: var(--text-2); margin-bottom: 10px; }
    .demo-list { display: grid; gap: 8px; }
    .demo-item { display: flex; align-items: center; gap: 10px; border: 1px solid var(--border); background: var(--surface-2); border-radius: 8px; padding: 8px 10px; cursor: pointer; text-align: left; }
    .demo-item:hover { border-color: var(--primary); background: var(--primary-50); }
    .demo-rol { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; min-width: 74px; text-align: center; }
    .demo-mail { font-size: 13px; color: var(--text-2); }
    @media (max-width: 960px) { .login { grid-template-columns: 1fr; } .hero { display: none; } }
  `],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly verClave = signal(false);

  readonly cuentas = [
    { rol: 'Empleado', email: 'empleado@empresa.com', tono: 'tone-blue' },
    { rol: 'Jefe', email: 'jefe@empresa.com', tono: 'tone-amber' },
    { rol: 'Admin RR.HH.', email: 'admin@empresa.com', tono: 'tone-violet' },
  ];

  usar(email: string): void {
    this.email = email;
    this.error.set(null);
  }

  ingresar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.auth.login({ email: this.email.trim(), password: this.password }).subscribe({
      next: () => this.router.navigate(['/panel']),
      error: err => {
        this.cargando.set(false);
        this.error.set(err.status === 0
          ? 'No se pudo conectar con el servidor.'
          : err.error?.message ?? 'Credenciales inválidas. Verifica tu correo y contraseña.');
      },
    });
  }
}
