package ec.espe.gestorinventario.aop;

import dev.langchain4j.exception.AuthenticationException;
import dev.langchain4j.exception.RateLimitException;
import ec.espe.gestorinventario.aop.annotation.ResilienteIA;
import ec.espe.gestorinventario.aop.aspect.ResilienciaAspect;
import org.junit.jupiter.api.Test;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Prueba el aspecto sin levantar Spring ni llamar a OpenAI: se aplica sobre un servicio falso.
 */
class ResilienciaAspectTest {

    /** Servicio falso que falla las primeras N veces con la excepción indicada. */
    static class ServicioFalso implements FallbackIA {
        final AtomicInteger llamadas = new AtomicInteger();
        RuntimeException error;
        int fallosAntesDeExito;
        long demoraMs;

        @ResilienteIA(timeoutSegundos = 2, reintentos = 1, backoffMilis = 50)
        public CompletableFuture<String> consultar(String mensaje, String email) {
            int n = llamadas.incrementAndGet();
            if (n <= fallosAntesDeExito) {
                return CompletableFuture.failedFuture(error);
            }
            return CompletableFuture.supplyAsync(() -> "ok:" + mensaje,
                    CompletableFuture.delayedExecutor(demoraMs, TimeUnit.MILLISECONDS));
        }

        @Override
        public Object respuestaDegradada(String metodo, Object[] argumentos, Throwable causa) {
            return "degradada:" + causa.getClass().getSimpleName();
        }
    }

    private ServicioFalso proxy(ServicioFalso objetivo) {
        AspectJProxyFactory factory = new AspectJProxyFactory(objetivo);
        factory.setProxyTargetClass(true);
        factory.addAspect(new ResilienciaAspect());
        return factory.getProxy();
    }

    @Test
    void reintentaUnaVezAnteError429YTermina() throws Exception {
        ServicioFalso servicio = new ServicioFalso();
        servicio.error = new RateLimitException("429");
        servicio.fallosAntesDeExito = 1;

        String resultado = proxy(servicio).consultar("hola", "a@b.com").get(5, TimeUnit.SECONDS);

        assertEquals("ok:hola", resultado);
        assertEquals(2, servicio.llamadas.get());
    }

    @Test
    void noReintentaAnteError401YUsaFallback() throws Exception {
        ServicioFalso servicio = new ServicioFalso();
        servicio.error = new AuthenticationException("401");
        servicio.fallosAntesDeExito = 5;

        String resultado = proxy(servicio).consultar("hola", "a@b.com").get(5, TimeUnit.SECONDS);

        assertEquals("degradada:AuthenticationException", resultado);
        assertEquals(1, servicio.llamadas.get());
    }

    @Test
    void timeoutDevuelveRespuestaDegradada() throws Exception {
        ServicioFalso servicio = new ServicioFalso();
        servicio.demoraMs = 4000; // más que el timeout de 2 s

        String resultado = proxy(servicio).consultar("hola", "a@b.com").get(5, TimeUnit.SECONDS);

        assertEquals("degradada:TimeoutException", resultado);
    }
}
