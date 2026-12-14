package ec.espe.gestorinventario.aop.aspect;

import dev.langchain4j.exception.InternalServerException;
import dev.langchain4j.exception.RateLimitException;
import ec.espe.gestorinventario.aop.FallbackIA;
import ec.espe.gestorinventario.aop.annotation.ResilienteIA;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

/**
 * Orden 2: resiliencia para llamadas al proveedor de IA.
 * <ol>
 *   <li><b>Reintento selectivo</b>: solo ante 429 (RateLimitException) y 5xx (InternalServerException),
 *       con espera (backoff) que se duplica en cada intento. Nunca ante 400 ni 401.</li>
 *   <li><b>Timeout</b>: ventana máxima total con {@code orTimeout}, incluidos los reintentos.</li>
 *   <li><b>Fallback</b>: si todo falla y el servicio implementa {@link FallbackIA}, se devuelve
 *       una respuesta degradada con datos locales en lugar de un HTTP 500.</li>
 * </ol>
 * La espera del backoff usa {@code CompletableFuture.delayedExecutor}, así que ningún hilo queda dormido.
 */
@Aspect
@Component
@Order(2)
public class ResilienciaAspect {

    private static final Logger log = LoggerFactory.getLogger(ResilienciaAspect.class);

    @Around("@annotation(resiliente)")
    public Object aplicarResiliencia(ProceedingJoinPoint joinPoint, ResilienteIA resiliente) {
        String metodo = joinPoint.getSignature().toShortString();
        // Contexto del hilo de Tomcat: los reintentos corren en otro hilo y lo necesitan
        // (por ejemplo, AuditoriaAspect lee de aquí el usuario autenticado y la IP).
        Contexto contexto = new Contexto(SecurityContextHolder.getContext(), RequestContextHolder.getRequestAttributes());

        CompletableFuture<Object> conTimeout = ejecutarConReintentos(
                joinPoint, resiliente.reintentos(), resiliente.backoffMilis(), metodo, contexto, true)
                .orTimeout(resiliente.timeoutSegundos(), TimeUnit.SECONDS);

        if (resiliente.conFallback() && joinPoint.getTarget() instanceof FallbackIA servicio) {
            return conTimeout.exceptionally(ex -> {
                Throwable causa = desenvolver(ex);
                log.warn("[RESILIENCIA] {} degradado por {}", metodo, causa.getClass().getSimpleName());
                return servicio.respuestaDegradada(joinPoint.getSignature().getName(), joinPoint.getArgs(), causa);
            });
        }
        return conTimeout;
    }

    private CompletableFuture<Object> ejecutarConReintentos(ProceedingJoinPoint joinPoint, int reintentosRestantes,
                                                            long backoffMilis, String metodo,
                                                            Contexto contexto, boolean primerIntento) {
        CompletableFuture<Object> intento = primerIntento ? invocar(joinPoint) : invocarConContexto(joinPoint, contexto);
        return intento
                .handle((valor, ex) -> {
                    if (ex == null) {
                        return CompletableFuture.completedFuture(valor);
                    }
                    Throwable causa = desenvolver(ex);
                    if (reintentosRestantes > 0 && esReintentable(causa)) {
                        log.warn("[RESILIENCIA] {} falló con {}; reintento en {} ms",
                                metodo, causa.getClass().getSimpleName(), backoffMilis);
                        return CompletableFuture
                                .runAsync(() -> { }, CompletableFuture.delayedExecutor(backoffMilis, TimeUnit.MILLISECONDS))
                                .thenCompose(nada -> ejecutarConReintentos(
                                        joinPoint, reintentosRestantes - 1, backoffMilis * 2, metodo, contexto, false));
                    }
                    return CompletableFuture.<Object>failedFuture(causa);
                })
                .thenCompose(Function.identity());
    }

    /** Ejecuta el método protegido; proceed() puede llamarse varias veces para reintentar. */
    @SuppressWarnings("unchecked")
    private CompletableFuture<Object> invocar(ProceedingJoinPoint joinPoint) {
        try {
            Object resultado = joinPoint.proceed();
            if (resultado instanceof CompletableFuture<?> futuro) {
                return (CompletableFuture<Object>) futuro;
            }
            return CompletableFuture.completedFuture(resultado);
        } catch (Throwable ex) {
            // Incluye RejectedExecutionException cuando el pool de IA está lleno
            return CompletableFuture.failedFuture(ex);
        }
    }

    /** Reintento desde otro hilo: restaura temporalmente el SecurityContext y la petición HTTP. */
    private CompletableFuture<Object> invocarConContexto(ProceedingJoinPoint joinPoint, Contexto contexto) {
        SecurityContext anteriorSeguridad = SecurityContextHolder.getContext();
        RequestAttributes anteriorPeticion = RequestContextHolder.getRequestAttributes();
        try {
            SecurityContextHolder.setContext(contexto.seguridad());
            RequestContextHolder.setRequestAttributes(contexto.peticion());
            return invocar(joinPoint);
        } finally {
            SecurityContextHolder.setContext(anteriorSeguridad);
            RequestContextHolder.setRequestAttributes(anteriorPeticion);
        }
    }

    private record Contexto(SecurityContext seguridad, RequestAttributes peticion) { }

    /** Solo fallas transitorias del proveedor: 429 (cuota) y 5xx (servicio no disponible). */
    static boolean esReintentable(Throwable causa) {
        return causa instanceof RateLimitException || causa instanceof InternalServerException;
    }

    static Throwable desenvolverONull(Throwable ex) {
        return ex == null ? null : desenvolver(ex);
    }

    static Throwable desenvolver(Throwable ex) {
        Throwable actual = ex;
        while ((actual instanceof CompletionException || actual instanceof ExecutionException)
                && actual.getCause() != null) {
            actual = actual.getCause();
        }
        return actual;
    }
}
