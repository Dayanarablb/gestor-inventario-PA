package ec.espe.gestorinventario.demo;

import java.util.List;

/**
 * Resultado de la simulación, con el detalle de cada petición para dibujar la línea de tiempo.
 */
public record BenchmarkResult(
        ModoEjecucion modo,
        int peticiones,
        int latenciaMs,
        int hilosServidor,
        long duracionTotalMs,
        double peticionesPorSegundo,
        int maxHilosHttpOcupados,
        int maxHilosBloqueados,
        long esperaPromedioEnColaMs,
        List<DetallePeticion> detalle
) {
    /**
     * @param numero       número de petición (1..N)
     * @param hiloHttp     hilo del pool HTTP que la recibió
     * @param hiloEspera   hilo que quedó esperando la E/S, o "ninguno" si no hubo hilo bloqueado
     * @param llegadaMs    instante en que llegó (siempre 0: llegan todas juntas)
     * @param inicioMs     instante en que un hilo HTTP la tomó (antes de eso estuvo en cola)
     * @param liberaHttpMs instante en que el hilo HTTP quedó libre para atender otra
     * @param finMs        instante en que la respuesta estuvo lista
     */
    public record DetallePeticion(
            int numero,
            String hiloHttp,
            String hiloEspera,
            long llegadaMs,
            long inicioMs,
            long liberaHttpMs,
            long finMs
    ) {}
}
