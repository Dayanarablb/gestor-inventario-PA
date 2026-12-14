package ec.espe.gestorinventario.demo;

/**
 * Las tres formas de atender una operación lenta de E/S (por ejemplo, la llamada a la IA).
 */
public enum ModoEjecucion {
    /** El hilo que atiende la petición se queda esperando (Thread-per-Request clásico). */
    BLOQUEANTE,
    /** El hilo que atiende delega el trabajo a otro pool y queda libre; otro hilo sí espera. */
    ASINCRONO,
    /** Nadie espera: se registra un callback y la respuesta llega cuando termina la E/S. */
    NO_BLOQUEANTE
}
