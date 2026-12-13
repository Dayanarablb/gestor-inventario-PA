package ec.espe.gestorinventario.aop.annotation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Publica la duración del método como métrica de Micrometer.
 * Consultable en GET /actuator/metrics/{nombre}.
 * <pre>{@code @RegistrarTiempo(nombre = "ia.chat")}</pre>
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RegistrarTiempo {
    String nombre();
}
