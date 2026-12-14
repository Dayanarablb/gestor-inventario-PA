package ec.espe.gestorinventario.demo;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 8 peticiones de 200 ms en un servidor con solo 2 hilos HTTP.
 * Teoría: bloqueante ≈ 4 tandas (≈800 ms); asíncrono y no bloqueante ≈ 1 tanda (≈200 ms).
 */
class ConcurrenciaDemoServiceTest {

    private final ConcurrenciaDemoService service = new ConcurrenciaDemoService();

    private BenchmarkResult correr(ModoEjecucion modo) {
        return service.simular(new BenchmarkRequest(modo, 8, 200, 2));
    }

    @Test
    void bloqueanteAtiendePorTandasYBloqueaLosHilosHttp() {
        BenchmarkResult r = correr(ModoEjecucion.BLOQUEANTE);
        assertTrue(r.duracionTotalMs() >= 780, "debería tardar ~800 ms y tardó " + r.duracionTotalMs());
        assertEquals(2, r.maxHilosBloqueados());
        assertEquals(8, r.detalle().size());
    }

    @Test
    void asincronoLiberaElHiloHttpPeroOcupaHilosDeTrabajo() {
        BenchmarkResult r = correr(ModoEjecucion.ASINCRONO);
        assertTrue(r.duracionTotalMs() < 600, "debería tardar ~200 ms y tardó " + r.duracionTotalMs());
        assertTrue(r.maxHilosBloqueados() > 2, "los hilos de trabajo son los que esperan");
        assertTrue(r.detalle().get(0).hiloEspera().startsWith("trabajo-"));
    }

    @Test
    void noBloqueanteNoDejaNingunHiloEsperando() {
        BenchmarkResult r = correr(ModoEjecucion.NO_BLOQUEANTE);
        assertTrue(r.duracionTotalMs() < 600, "debería tardar ~200 ms y tardó " + r.duracionTotalMs());
        assertEquals(0, r.maxHilosBloqueados());
    }
}
