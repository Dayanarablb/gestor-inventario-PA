import { Injectable, signal } from '@angular/core';

export type TipoToast = 'exito' | 'error' | 'info';

export interface Toast {
  id: number;
  tipo: TipoToast;
  titulo: string;
  mensaje?: string;
}

/** Notificaciones flotantes no intrusivas (reemplazan los modales de aviso). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 1;
  readonly toasts = signal<Toast[]>([]);

  exito(titulo: string, mensaje?: string): void { this.mostrar('exito', titulo, mensaje); }
  error(titulo: string, mensaje?: string): void { this.mostrar('error', titulo, mensaje, 6000); }
  info(titulo: string, mensaje?: string): void { this.mostrar('info', titulo, mensaje); }

  cerrar(id: number): void {
    this.toasts.update(lista => lista.filter(t => t.id !== id));
  }

  private mostrar(tipo: TipoToast, titulo: string, mensaje?: string, duracion = 4000): void {
    const id = this.siguienteId++;
    this.toasts.update(lista => [...lista, { id, tipo, titulo, mensaje }]);
    setTimeout(() => this.cerrar(id), duracion);
  }
}
