import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  BenchmarkRequest, BenchmarkResult, MonitorEstado, RegistroUsuarioRequest, ResumenDashboard, Usuario
} from '../models/models';
import { environment } from '../../../environments/environment';

/** Panel, directorio de usuarios y laboratorio de concurrencia. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  resumen(): Observable<ResumenDashboard> {
    return this.http.get<ResumenDashboard>(`${this.api}/dashboard/resumen`);
  }

  usuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${this.api}/usuarios`);
  }

  registrarUsuario(req: RegistroUsuarioRequest): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.api}/auth/register`, req);
  }

  benchmark(req: BenchmarkRequest): Observable<BenchmarkResult> {
    return this.http.post<BenchmarkResult>(`${this.api}/demo/benchmark`, req);
  }

  monitor(): Observable<MonitorEstado> {
    return this.http.get<MonitorEstado>(`${this.api}/demo/monitor`);
  }
}
