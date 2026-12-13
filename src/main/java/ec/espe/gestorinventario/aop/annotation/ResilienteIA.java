package ec.espe.gestorinventario.aop.annotation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Aplica timeout, reintento selectivo (solo 429 y 5xx) y respuesta degradada
 * a un método que devuelve {@code CompletableFuture}.
 * <pre>{@code @ResilienteIA(timeoutSegundos = 8, reintentos = 1, backoffMilis = 1500)}</pre>
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface ResilienteIA {
    int timeoutSegundos() default 8;
    int reintentos() default 1;
    long backoffMilis() default 1500;
    /** Si es true y el método devuelve ChatResponseDTO, ante fallo se responde con datos locales en lugar de error. */
    boolean conFallback() default true;
}
