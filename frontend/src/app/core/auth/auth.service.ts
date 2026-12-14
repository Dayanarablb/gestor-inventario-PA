import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LoginRequest, LoginResponse } from '../models/models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'rrhh_auth_token';
  private readonly USER_KEY = 'rrhh_auth_user';

  private currentUserSignal = signal<LoginResponse | null>(this.getStoredUser());
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.currentUserSignal());
  readonly esAdmin = computed(() => this.tiene('ROLE_ADMIN_RRHH'));
  readonly esJefe = computed(() => this.tiene('ROLE_JEFE'));
  readonly esAprobador = computed(() => this.esAdmin() || this.esJefe());
  readonly rolVisible = computed(() =>
    this.esAdmin() ? 'Administración RR.HH.' : this.esJefe() ? 'Jefe de área' : 'Colaborador');
  readonly iniciales = computed(() => {
    const nombre = this.currentUserSignal()?.nombreCompleto ?? '';
    return nombre.replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map(p => p[0] ?? '').join('').toUpperCase();
  });

  constructor(private http: HttpClient) {}

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(res => {
        localStorage.setItem(this.TOKEN_KEY, res.token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(res));
        this.currentUserSignal.set(res);
      })
    );
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.currentUserSignal.set(null);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  hasRole(role: string): boolean {
    return this.tiene(role);
  }

  updateVacationDays(days: number): void {
    const current = this.currentUserSignal();
    if (current && current.diasVacacionesDisponibles !== days) {
      const updated = { ...current, diasVacacionesDisponibles: days };
      localStorage.setItem(this.USER_KEY, JSON.stringify(updated));
      this.currentUserSignal.set(updated);
    }
  }

  private tiene(role: string): boolean {
    return this.currentUserSignal()?.roles.includes(role) ?? false;
  }

  private getStoredUser(): LoginResponse | null {
    try {
      const raw = localStorage.getItem(this.USER_KEY);
      return raw ? (JSON.parse(raw) as LoginResponse) : null;
    } catch {
      return null;
    }
  }
}
