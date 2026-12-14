package ec.espe.gestorinventario.demo;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Laboratorio de concurrencia: compara en vivo los modelos bloqueante, asíncrono y no bloqueante,
 * y muestra el estado real de los pools de hilos de la aplicación.
 */
@RestController
@RequestMapping("/api/demo")
public class ConcurrenciaDemoController {

    private final ConcurrenciaDemoService demoService;
    private final MonitorService monitorService;

    public ConcurrenciaDemoController(ConcurrenciaDemoService demoService, MonitorService monitorService) {
        this.demoService = demoService;
        this.monitorService = monitorService;
    }

    /** La propia simulación es asíncrona: no retiene un hilo de Tomcat mientras corre. */
    @PostMapping("/benchmark")
    public CompletableFuture<ResponseEntity<BenchmarkResult>> benchmark(@Valid @RequestBody BenchmarkRequest request) {
        return demoService.ejecutar(request).thenApply(ResponseEntity::ok);
    }

    @GetMapping("/monitor")
    public Map<String, Object> monitor() {
        return monitorService.estado();
    }
}
