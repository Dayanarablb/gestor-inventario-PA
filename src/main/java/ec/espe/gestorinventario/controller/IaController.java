package ec.espe.gestorinventario.controller;

import ec.espe.gestorinventario.dto.request.ChatRequestDTO;
import ec.espe.gestorinventario.dto.request.TextoLibreDTO;
import ec.espe.gestorinventario.dto.response.ChatResponseDTO;
import ec.espe.gestorinventario.dto.response.ClasificacionResponseDTO;
import ec.espe.gestorinventario.service.IaConsultaService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.concurrent.CompletableFuture;

/**
 * Endpoints de IA asíncronos.
 * <p>
 * Al devolver {@code CompletableFuture}, Spring MVC libera el hilo http-nio de Tomcat de inmediato
 * y reanuda la respuesta cuando la promesa termina en el pool "ia-*". El contrato JSON
 * (ChatResponseDTO / ClasificacionResponseDTO) no cambia, así que Angular no necesita cambios.
 */
@RestController
@RequestMapping("/api/ia")
public class IaController {

    private static final Logger log = LoggerFactory.getLogger(IaController.class);

    private final IaConsultaService iaConsultaService;

    public IaController(IaConsultaService iaConsultaService) {
        this.iaConsultaService = iaConsultaService;
    }

    @PostMapping("/chat")
    public CompletableFuture<ResponseEntity<ChatResponseDTO>> chat(@Valid @RequestBody ChatRequestDTO request,
                                                                   Authentication auth) {
        log.debug("Consulta a asistente IA por usuario: {} (hilo {})", auth.getName(), Thread.currentThread().getName());
        // Timeout, reintentos y respuesta degradada los aplica ResilienciaAspect (@ResilienteIA)
        return iaConsultaService.consultar(request.mensaje(), auth.getName())
                .thenApply(ResponseEntity::ok);
    }

    @PostMapping("/clasificar")
    public CompletableFuture<ResponseEntity<ClasificacionResponseDTO>> clasificar(@Valid @RequestBody TextoLibreDTO request) {
        return iaConsultaService.clasificar(request.texto())
                .thenApply(ResponseEntity::ok)
                .exceptionally(ex -> {
                    log.warn("Falló la clasificación con IA ({})", ex.getClass().getSimpleName());
                    return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).<ClasificacionResponseDTO>build();
                });
    }
}
