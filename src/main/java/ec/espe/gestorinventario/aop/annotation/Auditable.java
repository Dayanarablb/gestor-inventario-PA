package ec.espe.gestorinventario.aop.annotation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Registra en la tabla de auditoría la acción de negocio, el usuario y el resultado (EXITO/FALLO).
 * <pre>{@code @Auditable(accion = "Consulta al asistente IA", modulo = "IA")}</pre>
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Auditable {
    String accion();
    String modulo() default "RRHH";
}
