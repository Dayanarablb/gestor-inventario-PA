import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  AuditoriaLog, CrearSolicitudRequest, DecisionSolicitudRequest, Pagina, PoliticaEmpresa, PoliticaRequest, Solicitud
} from '../../core/models/models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SolicitudService {
  private readonly baseUrl = `${environment.apiUrl}/solicitudes`;
  private readonly apiBase = environment.apiUrl;

  constructor(private http: HttpClient) {}

  /* ---- Solicitudes ---- */
  crearSolicitud(payload: CrearSolicitudRequest): Observable<Solicitud> {
    return this.http.post<Solicitud>(this.baseUrl, payload);
  }

  obtenerMisSolicitudes(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(`${this.baseUrl}/mis-solicitudes`);
  }

  obtenerPendientesAprobacion(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(`${this.baseUrl}/pendientes-aprobacion`);
  }

  obtenerTodas(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(this.baseUrl);
  }

  tomarDecision(solicitudId: number, decision: DecisionSolicitudRequest): Observable<Solicitud> {
    return this.http.patch<Solicitud>(`${this.baseUrl}/${solicitudId}/decision`, decision);
  }

  /* ---- Auditoría ---- */
  obtenerLogsAuditoria(): Observable<AuditoriaLog[]> {
    return this.http.get<AuditoriaLog[]>(`${this.apiBase}/auditoria/logs`);
  }

  /* ---- Políticas ---- */
  obtenerPoliticas(): Observable<PoliticaEmpresa[]> {
    return this.http.get<PoliticaEmpresa[]>(`${this.apiBase}/politicas/activas`);
  }

  obtenerTodasLasPoliticas(): Observable<PoliticaEmpresa[]> {
    return this.http
      .get<Pagina<PoliticaEmpresa>>(`${this.apiBase}/politicas`, { params: { size: 100, sort: 'id' } })
      .pipe(map(p => p.content));
  }

  crearPolitica(req: PoliticaRequest): Observable<PoliticaEmpresa> {
    return this.http.post<PoliticaEmpresa>(`${this.apiBase}/politicas`, req);
  }

  actualizarPolitica(id: number, req: PoliticaRequest): Observable<PoliticaEmpresa> {
    return this.http.put<PoliticaEmpresa>(`${this.apiBase}/politicas/${id}`, req);
  }

  eliminarPolitica(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/politicas/${id}`);
  }
}
