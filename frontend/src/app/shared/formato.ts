import { EstadoSolicitud } from '../core/models/models';

export const ESTADOS: Record<EstadoSolicitud, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente', clase: 'b-pending' },
  APROBADA_JEFE: { texto: 'Aprobada', clase: 'b-approved' },
  APROBADA_RRHH: { texto: 'Aprobada RR.HH.', clase: 'b-approved' },
  RECHAZADA: { texto: 'Rechazada', clase: 'b-rejected' },
};

export const TIPOS_SOLICITUD = [
  { codigo: 'VACACIONES', nombre: 'Vacaciones anuales', icono: 'sun', descripcion: 'Descanso remunerado. Se descuenta de tu saldo.' },
  { codigo: 'PERMISO_MEDICO', nombre: 'Permiso médico', icono: 'heart', descripcion: 'Cita o reposo con certificado médico.' },
  { codigo: 'REEMBOLSO', nombre: 'Reembolso de gastos', icono: 'dollar', descripcion: 'Gastos operativos con factura.' },
  { codigo: 'CERTIFICADO_LABORAL', nombre: 'Certificado laboral', icono: 'award', descripcion: 'Constancia de trabajo e ingresos.' },
];

export function iconoTipo(codigo: string): string {
  return TIPOS_SOLICITUD.find(t => t.codigo === codigo)?.icono ?? 'file';
}

export function fecha(valor?: string | null): string {
  if (!valor) return '—';
  const d = new Date(valor.length <= 10 ? `${valor}T00:00:00` : valor);
  return isNaN(d.getTime()) ? valor : d.toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fechaHora(valor?: string | null): string {
  if (!valor) return '—';
  const d = new Date(valor);
  return isNaN(d.getTime())
    ? valor
    : d.toLocaleString('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function haceCuanto(valor?: string | null): string {
  if (!valor) return '';
  const seg = Math.round((Date.now() - new Date(valor).getTime()) / 1000);
  if (isNaN(seg)) return '';
  if (seg < 60) return 'hace unos segundos';
  if (seg < 3600) return `hace ${Math.round(seg / 60)} min`;
  if (seg < 86400) return `hace ${Math.round(seg / 3600)} h`;
  return `hace ${Math.round(seg / 86400)} d`;
}

/** Mensaje legible de un error HTTP del backend (ErrorResponse de Spring). */
export function mensajeError(err: unknown, porDefecto: string): string {
  const e = err as { error?: { message?: string; errors?: string[] } } | null;
  const detalle = e?.error?.errors?.length ? `: ${e.error.errors.join(', ')}` : '';
  return (e?.error?.message ?? porDefecto) + detalle;
}
