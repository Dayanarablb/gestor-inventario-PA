package ec.espe.gestorinventario.demo;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Parámetros de la simulación.
 *
 * @param modo          forma de atender las peticiones
 * @param peticiones    cuántas peticiones llegan al mismo tiempo
 * @param latenciaMs    cuánto tarda la operación de E/S simulada (como la IA)
 * @param hilosServidor tamaño del pool de hilos HTTP simulado (Tomcat trae 200; aquí se usa un número pequeño para ver el efecto)
 */
public record BenchmarkRequest(
        @NotNull ModoEjecucion modo,
        @NotNull @Min(1) @Max(60) Integer peticiones,
        @NotNull @Min(100) @Max(3000) Integer latenciaMs,
        @NotNull @Min(1) @Max(16) Integer hilosServidor
) {}
