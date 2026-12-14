package ec.espe.gestorinventario.demo;

import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Simula un servidor con un pool de hilos HTTP pequeño que recibe N peticiones a la vez, cada una
 * con una operación de E/S lenta (como la llamada a la IA), y la atiende de tres formas:
 * <ul>
 *   <li><b>Bloqueante</b>: el hilo HTTP duerme durante toda la E/S. Si hay más peticiones que hilos,
 *       las demás esperan en cola: el tiempo total crece por "tandas".</li>
 *   <li><b>Asíncrono</b>: el hilo HTTP entrega el trabajo a un pool de trabajadores
 *       ({@code CompletableFuture.supplyAsync}) y queda libre al instante. La E/S sigue bloqueando,
 *       pero un hilo del pool de trabajo, no uno HTTP (es lo que hace hoy {@code /api/ia/chat}).</li>
 *   <li><b>No bloqueante</b>: nadie duerme; se programa un callback ({@code delayedExecutor}) que
 *       completa la respuesta cuando la E/S termina. Es el modelo de WebFlux / Netty.</li>
 * </ul>
 * Los pools se crean por simulación y se cierran al terminar, para no interferir con la aplicación.
 */
@Service
public class ConcurrenciaDemoService {

    private static final int HILOS_TRABAJO = 32;

    /** Hilo propio para correr cada simulación sin ocupar hilos de Tomcat ni del ForkJoinPool común. */
    private final ExecutorService ejecutorSimulaciones = Executors.newCachedThreadPool(fabrica("demo-"));

    public CompletableFuture<BenchmarkResult> ejecutar(BenchmarkRequest req) {
        return CompletableFuture.supplyAsync(() -> simular(req), ejecutorSimulaciones);
    }

    BenchmarkResult simular(BenchmarkRequest req) {
        int n = req.peticiones();
        int latencia = req.latenciaMs();
        ExecutorService poolHttp = Executors.newFixedThreadPool(req.hilosServidor(), fabrica("http-sim-"));
        ExecutorService poolTrabajo = Executors.newFixedThreadPool(HILOS_TRABAJO, fabrica("trabajo-"));
        // Solo ejecuta callbacks instantáneos; nunca queda esperando la E/S
        ExecutorService poolCallbacks = Executors.newFixedThreadPool(2, fabrica("callback-"));

        AtomicInteger httpOcupados = new AtomicInteger();
        AtomicInteger maxHttp = new AtomicInteger();
        AtomicInteger bloqueados = new AtomicInteger();
        AtomicInteger maxBloqueados = new AtomicInteger();

        long t0 = System.nanoTime();
        List<CompletableFuture<BenchmarkResult.DetallePeticion>> futuros = new ArrayList<>();

        try {
            for (int i = 1; i <= n; i++) {
                final int numero = i;
                CompletableFuture<BenchmarkResult.DetallePeticion> respuesta = new CompletableFuture<>();
                futuros.add(respuesta);

                poolHttp.execute(() -> {
                    long inicio = ms(t0);
                    String hiloHttp = Thread.currentThread().getName();
                    actualizarMax(maxHttp, httpOcupados.incrementAndGet());
                    try {
                        switch (req.modo()) {
                            case BLOQUEANTE -> {
                                // El hilo HTTP queda congelado esperando la E/S
                                actualizarMax(maxBloqueados, bloqueados.incrementAndGet());
                                dormir(latencia);
                                bloqueados.decrementAndGet();
                                long fin = ms(t0);
                                respuesta.complete(new BenchmarkResult.DetallePeticion(
                                        numero, hiloHttp, hiloHttp, 0, inicio, fin, fin));
                            }
                            case ASINCRONO -> {
                                // Se delega a otro pool; el hilo HTTP sale de inmediato
                                CompletableFuture.supplyAsync(() -> {
                                    actualizarMax(maxBloqueados, bloqueados.incrementAndGet());
                                    dormir(latencia);
                                    bloqueados.decrementAndGet();
                                    return Thread.currentThread().getName();
                                }, poolTrabajo).thenAccept(hiloTrabajo -> respuesta.complete(
                                        new BenchmarkResult.DetallePeticion(numero, hiloHttp, hiloTrabajo, 0,
                                                inicio, inicio, ms(t0))));
                            }
                            case NO_BLOQUEANTE -> {
                                // Ningún hilo espera: un temporizador completa la respuesta al terminar la E/S
                                CompletableFuture.runAsync(() -> { },
                                        CompletableFuture.delayedExecutor(latencia, TimeUnit.MILLISECONDS, poolCallbacks))
                                        .thenRun(() -> respuesta.complete(new BenchmarkResult.DetallePeticion(
                                                numero, hiloHttp, "ninguno (callback)", 0, inicio, inicio, ms(t0))));
                            }
                        }
                    } finally {
                        httpOcupados.decrementAndGet();
                    }
                });
            }

            CompletableFuture.allOf(futuros.toArray(CompletableFuture[]::new)).get(90, TimeUnit.SECONDS);
        } catch (Exception e) {
            throw new IllegalStateException("La simulación no terminó a tiempo", e);
        } finally {
            poolHttp.shutdownNow();
            poolTrabajo.shutdownNow();
            poolCallbacks.shutdownNow();
        }

        long total = ms(t0);
        List<BenchmarkResult.DetallePeticion> detalle = futuros.stream()
                .map(CompletableFuture::join)
                .sorted(Comparator.comparingInt(BenchmarkResult.DetallePeticion::numero))
                .toList();
        long esperaPromedio = Math.round(detalle.stream().mapToLong(BenchmarkResult.DetallePeticion::inicioMs).average().orElse(0));
        double rps = total == 0 ? n : Math.round(n * 1000.0 / total * 10) / 10.0;

        return new BenchmarkResult(req.modo(), n, latencia, req.hilosServidor(), total, rps,
                maxHttp.get(), maxBloqueados.get(), esperaPromedio, detalle);
    }

    @PreDestroy
    void cerrar() {
        ejecutorSimulaciones.shutdownNow();
    }

    private static long ms(long t0) {
        return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - t0);
    }

    private static void dormir(int ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static void actualizarMax(AtomicInteger max, int valor) {
        max.accumulateAndGet(valor, Math::max);
    }

    private static ThreadFactory fabrica(String prefijo) {
        AtomicInteger contador = new AtomicInteger();
        return r -> {
            Thread t = new Thread(r, prefijo + contador.incrementAndGet());
            t.setDaemon(true);
            return t;
        };
    }
}
