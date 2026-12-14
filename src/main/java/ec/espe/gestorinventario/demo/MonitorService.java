package ec.espe.gestorinventario.demo;

import ec.espe.gestorinventario.config.AsyncConfig;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Service;

import java.lang.management.ManagementFactory;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/** Foto en vivo de los pools reales de la aplicación y de las métricas de IA publicadas por los aspectos. */
@Service
public class MonitorService {

    private final ThreadPoolTaskExecutor iaExecutor;
    private final ThreadPoolTaskExecutor auditoriaExecutor;
    private final MeterRegistry registry;

    public MonitorService(@Qualifier(AsyncConfig.IA_EXECUTOR) ThreadPoolTaskExecutor iaExecutor,
                          @Qualifier(AsyncConfig.AUDITORIA_EXECUTOR) ThreadPoolTaskExecutor auditoriaExecutor,
                          MeterRegistry registry) {
        this.iaExecutor = iaExecutor;
        this.auditoriaExecutor = auditoriaExecutor;
        this.registry = registry;
    }

    public Map<String, Object> estado() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("pools", List.of(pool("ia-*", "Inteligencia artificial", iaExecutor),
                pool("audit-*", "Auditoría asíncrona", auditoriaExecutor)));
        var hilos = ManagementFactory.getThreadMXBean();
        r.put("hilosJvm", hilos.getThreadCount());
        r.put("hilosJvmPico", hilos.getPeakThreadCount());
        r.put("metricas", List.of(metrica("ia.chat", "Asistente IA (chat)"), metrica("ia.clasificar", "Clasificador IA")));
        return r;
    }

    private static Map<String, Object> pool(String nombre, String descripcion, ThreadPoolTaskExecutor ex) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("nombre", nombre);
        p.put("descripcion", descripcion);
        p.put("activos", ex.getActiveCount());
        p.put("tamanoActual", ex.getPoolSize());
        p.put("maximo", ex.getMaxPoolSize());
        p.put("enCola", ex.getQueueSize());
        p.put("capacidadCola", ex.getQueueCapacity());
        p.put("completadas", ex.getThreadPoolExecutor().getCompletedTaskCount());
        return p;
    }

    private Map<String, Object> metrica(String nombre, String descripcion) {
        long total = 0;
        long errores = 0;
        double suma = 0;
        double max = 0;
        for (Timer t : registry.find(nombre).timers()) {
            total += t.count();
            suma += t.totalTime(TimeUnit.MILLISECONDS);
            max = Math.max(max, t.max(TimeUnit.MILLISECONDS));
            if ("error".equals(t.getId().getTag("resultado"))) {
                errores += t.count();
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("nombre", nombre);
        m.put("descripcion", descripcion);
        m.put("llamadas", total);
        m.put("errores", errores);
        m.put("promedioMs", total == 0 ? 0 : Math.round(suma / total));
        m.put("maximoMs", Math.round(max));
        return m;
    }
}
