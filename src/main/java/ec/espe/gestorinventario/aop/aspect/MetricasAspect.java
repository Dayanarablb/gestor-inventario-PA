package ec.espe.gestorinventario.aop.aspect;

import ec.espe.gestorinventario.aop.annotation.RegistrarTiempo;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Orden 1 (el más externo): mide el tiempo total de la operación, incluidos reintentos y fallback.
 * <p>
 * Si el método devuelve un CompletableFuture, el tiempo se registra cuando la promesa termina,
 * no cuando el método retorna (que es casi inmediato porque el trabajo sigue en otro hilo).
 */
@Aspect
@Component
@Order(1)
public class MetricasAspect {

    private static final Logger log = LoggerFactory.getLogger(MetricasAspect.class);

    private final MeterRegistry registry;

    public MetricasAspect(MeterRegistry registry) {
        this.registry = registry;
    }

    @Around("@annotation(registrarTiempo)")
    public Object medir(ProceedingJoinPoint joinPoint, RegistrarTiempo registrarTiempo) throws Throwable {
        long inicio = System.nanoTime();
        Object resultado;
        try {
            resultado = joinPoint.proceed();
        } catch (Throwable ex) {
            registrar(registrarTiempo.nombre(), inicio, "error");
            throw ex;
        }

        if (resultado instanceof CompletableFuture<?> futuro) {
            return futuro.whenComplete((valor, error) ->
                    registrar(registrarTiempo.nombre(), inicio, error == null ? "ok" : "error"));
        }
        registrar(registrarTiempo.nombre(), inicio, "ok");
        return resultado;
    }

    private void registrar(String nombre, long inicio, String resultado) {
        long duracion = System.nanoTime() - inicio;
        Timer.builder(nombre)
                .tag("resultado", resultado)
                .register(registry)
                .record(duracion, TimeUnit.NANOSECONDS);
        log.debug("[METRICA] {} -> {} ms ({})", nombre, TimeUnit.NANOSECONDS.toMillis(duracion), resultado);
    }
}
