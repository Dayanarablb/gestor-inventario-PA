export type Rol = 'ROLE_EMPLEADO' | 'ROLE_JEFE' | 'ROLE_ADMIN_RRHH';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  email: string;
  nombreCompleto: string;
  diasVacacionesDisponibles: number;
  roles: string[];
}

export type EstadoSolicitud = 'PENDIENTE' | 'APROBADA_JEFE' | 'APROBADA_RRHH' | 'RECHAZADA';

export interface Solicitud {
  id: number;
  empleadoId: number;
  empleadoNombre: string;
  empleadoEmail: string;
  tipoSolicitudCodigo: string;
  tipoSolicitudNombre: string;
  fechaInicio: string;
  fechaFin?: string;
  diasSolicitados: number;
  motivo: string;
  montoReembolso?: number;
  estado: EstadoSolicitud;
  aprobadorNombre?: string;
  observacionAprobador?: string;
  fechaCreacion: string;
}

export interface CrearSolicitudRequest {
  codigoTipoSolicitud: string;
  fechaInicio: string;
  fechaFin?: string;
  diasSolicitados: number;
  motivo: string;
  montoReembolso?: number;
}

export interface DecisionSolicitudRequest {
  aprobada: boolean;
  observacion: string;
}

export interface ChatResponse {
  respuesta: string;
  tieneContextoPoliticas: boolean;
}

export interface ClasificacionResponse {
  tipoSolicitud: string;
  nivelUrgencia: 'BAJA' | 'MEDIA' | 'ALTA';
  responsableAsignado: string;
  justificacionBreve: string;
}

export interface AuditoriaLog {
  id: number;
  usuarioEmail: string;
  metodoHttp: string;
  uriAccedida: string;
  ipOrigen: string;
  codigoEstadoHttp: number;
  timestamp: string;
  metadata: string;
}

export interface PoliticaEmpresa {
  id: number;
  titulo: string;
  categoria: string;
  contenido: string;
  activo: boolean;
  version: number;
  creadoEn?: string;
  actualizadoEn?: string;
}

export interface PoliticaRequest {
  titulo: string;
  categoria: string;
  contenido: string;
  activo: boolean;
  version?: number;
}

export interface Pagina<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

export interface Usuario {
  id: number;
  email: string;
  nombreCompleto: string;
  diasVacacionesDisponibles: number;
  activo: boolean;
  emailJefeDirecto?: string;
  roles: string[];
}

export interface RegistroUsuarioRequest {
  email: string;
  password: string;
  nombreCompleto: string;
  diasVacacionesDisponibles: number;
  roles: string[];
  emailJefeDirecto?: string;
}

export type ConteoPorClave = Record<string, number>;

export interface ResumenDashboard {
  nombre: string;
  diasDisponibles: number;
  misSolicitudes: ConteoPorClave;
  misSolicitudesPorTipo: ConteoPorClave;
  pendientesPorAprobar?: number;
  global?: {
    porEstado: ConteoPorClave;
    porTipo: ConteoPorClave;
    totalUsuarios: number;
    eventosAuditoria: number;
  };
}

/* ---------- Laboratorio de concurrencia ---------- */
export type ModoEjecucion = 'BLOQUEANTE' | 'ASINCRONO' | 'NO_BLOQUEANTE';

export interface BenchmarkRequest {
  modo: ModoEjecucion;
  peticiones: number;
  latenciaMs: number;
  hilosServidor: number;
}

export interface DetallePeticion {
  numero: number;
  hiloHttp: string;
  hiloEspera: string;
  llegadaMs: number;
  inicioMs: number;
  liberaHttpMs: number;
  finMs: number;
}

export interface BenchmarkResult {
  modo: ModoEjecucion;
  peticiones: number;
  latenciaMs: number;
  hilosServidor: number;
  duracionTotalMs: number;
  peticionesPorSegundo: number;
  maxHilosHttpOcupados: number;
  maxHilosBloqueados: number;
  esperaPromedioEnColaMs: number;
  detalle: DetallePeticion[];
}

export interface PoolEstado {
  nombre: string;
  descripcion: string;
  activos: number;
  tamanoActual: number;
  maximo: number;
  enCola: number;
  capacidadCola: number;
  completadas: number;
}

export interface MetricaEstado {
  nombre: string;
  descripcion: string;
  llamadas: number;
  errores: number;
  promedioMs: number;
  maximoMs: number;
}

export interface MonitorEstado {
  pools: PoolEstado[];
  hilosJvm: number;
  hilosJvmPico: number;
  metricas: MetricaEstado[];
}
