package ec.espe.gestorinventario.aop.aspect;

import ec.espe.gestorinventario.aop.annotation.Auditable;
import ec.espe.gestorinventario.service.AuditoriaService;
import jakarta.servlet.http.HttpServletRequest;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.concurrent.CompletableFuture;

/**
 * Orden 3 (el más interno): registra el resultado real de cada intento (EXITO/FALLO).
 * <p>
 * El usuario, la IP y la URI se leen aquí, en el hilo de Tomcat, porque el SecurityContext
 * y la petición HTTP no viajan automáticamente a los hilos del pool "ia-*". Se copian a
 * String antes de cambiar de hilo. La inserción en BD es @Async (pool "audit-*").
 */
@Aspect
@Component
@Order(3)
public class AuditoriaAspect {

    private final AuditoriaService auditoriaService;

    public AuditoriaAspect(AuditoriaService auditoriaService) {
        this.auditoriaService = auditoriaService;
    }

    @Around("@annotation(auditable)")
    public Object auditar(ProceedingJoinPoint joinPoint, Auditable auditable) throws Throwable {
        final String usuario = usuarioActual();
        final HttpServletRequest request = peticionActual();
        final String metodoHttp = request != null ? request.getMethod() : "N/A";
        final String ip = request != null ? request.getRemoteAddr() : null;
        final String accion = "[" + auditable.modulo() + "] " + auditable.accion();
        final long inicio = System.currentTimeMillis();

        Object resultado;
        try {
            resultado = joinPoint.proceed();
        } catch (Throwable ex) {
            registrar(usuario, metodoHttp, accion, ip, inicio, ex);
            throw ex;
        }

        if (resultado instanceof CompletableFuture<?> futuro) {
            return futuro.whenComplete((valor, error) ->
                    registrar(usuario, metodoHttp, accion, ip, inicio, ResilienciaAspect.desenvolverONull(error)));
        }
        registrar(usuario, metodoHttp, accion, ip, inicio, null);
        return resultado;
    }

    private void registrar(String usuario, String metodoHttp, String accion, String ip, long inicio, Throwable error) {
        long ms = System.currentTimeMillis() - inicio;
        String estado = error == null
                ? "EXITO (" + ms + " ms)"
                : "FALLO: " + error.getClass().getSimpleName() + " (" + ms + " ms)";
        auditoriaService.registrarEvento(usuario, metodoHttp, accion, ip, error == null ? 200 : 503, estado);
    }

    private static String usuarioActual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            return "ANONIMO";
        }
        return auth.getName();
    }

    private static HttpServletRequest peticionActual() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes atributos) {
            return atributos.getRequest();
        }
        return null;
    }
}
