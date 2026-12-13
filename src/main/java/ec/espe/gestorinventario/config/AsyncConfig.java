package ec.espe.gestorinventario.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/**
 * Pools de hilos aislados (patrón Bulkhead).
 * <p>
 * El trabajo lento (IA y auditoría) se ejecuta en sus propios pools y no en los hilos
 * http-nio de Tomcat. Si la IA se satura, solo se llena "ia-*"; login, solicitudes
 * y políticas siguen respondiendo con los hilos de Tomcat.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    public static final String IA_EXECUTOR = "iaTaskExecutor";
    public static final String AUDITORIA_EXECUTOR = "auditoriaTaskExecutor";

    @Bean(IA_EXECUTOR)
    public ThreadPoolTaskExecutor iaTaskExecutor(
            @Value("${app.async.ia.core-size:8}") int core,
            @Value("${app.async.ia.max-size:16}") int max,
            @Value("${app.async.ia.queue-capacity:100}") int cola) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(core);
        executor.setMaxPoolSize(max);
        executor.setQueueCapacity(cola);
        executor.setThreadNamePrefix("ia-");
        // Si el pool y la cola están llenos se rechaza la tarea (RejectedExecutionException):
        // el aspecto de resiliencia la convierte en respuesta degradada en vez de bloquear a Tomcat.
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(10);
        executor.initialize();
        return executor;
    }

    @Bean(AUDITORIA_EXECUTOR)
    public ThreadPoolTaskExecutor auditoriaTaskExecutor(
            @Value("${app.async.auditoria.core-size:4}") int core,
            @Value("${app.async.auditoria.max-size:8}") int max,
            @Value("${app.async.auditoria.queue-capacity:500}") int cola) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(core);
        executor.setMaxPoolSize(max);
        executor.setQueueCapacity(cola);
        executor.setThreadNamePrefix("audit-");
        // Si la cola de auditoría se llena, la inserción la hace el hilo que llamó: se pierde
        // algo de latencia pero nunca se pierde un registro de auditoría.
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(10);
        executor.initialize();
        return executor;
    }
}
