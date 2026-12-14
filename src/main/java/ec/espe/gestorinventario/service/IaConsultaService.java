package ec.espe.gestorinventario.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import ec.espe.gestorinventario.ai.service.HrAssistantService;
import ec.espe.gestorinventario.ai.service.HrClasificadorService;
import ec.espe.gestorinventario.aop.FallbackIA;
import ec.espe.gestorinventario.aop.annotation.Auditable;
import ec.espe.gestorinventario.aop.annotation.RegistrarTiempo;
import ec.espe.gestorinventario.aop.annotation.ResilienteIA;
import ec.espe.gestorinventario.config.AsyncConfig;
import ec.espe.gestorinventario.dto.response.ChatResponseDTO;
import ec.espe.gestorinventario.dto.response.ClasificacionResponseDTO;
import ec.espe.gestorinventario.entity.PoliticaEmpresa;
import ec.espe.gestorinventario.entity.Usuario;
import ec.espe.gestorinventario.repository.PoliticaEmpresaRepository;
import ec.espe.gestorinventario.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.stream.Collectors;

/**
 * Servicio envoltorio de la IA (RAG): concentra las consultas a PostgreSQL, el armado del
 * contexto y la llamada al modelo. Los aspectos se aplican sobre este bean de Spring y no sobre
 * el proxy que genera LangChain4j.
 * <p>
 * <b>Por qué {@code supplyAsync} y no {@code @Async}:</b> Spring coloca el interceptor de
 * {@code @Async} por delante de los aspectos (es el más externo). Con {@code @Async} los aspectos
 * correrían dentro del hilo "ia-*", sin usuario autenticado y después de que la llamada bloqueante
 * ya terminó, de modo que el {@code orTimeout} nunca actuaría. Enviando el trabajo explícitamente al
 * pool, los aspectos corren en el hilo de Tomcat y envuelven una promesa realmente pendiente.
 */
@Service
public class IaConsultaService implements FallbackIA {

    private final UsuarioRepository usuarioRepository;
    private final PoliticaEmpresaRepository politicaRepository;
    private final HrAssistantService hrAssistantService;
    private final HrClasificadorService hrClasificadorService;
    private final Executor iaTaskExecutor;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public IaConsultaService(UsuarioRepository usuarioRepository,
                             PoliticaEmpresaRepository politicaRepository,
                             HrAssistantService hrAssistantService,
                             HrClasificadorService hrClasificadorService,
                             @Qualifier(AsyncConfig.IA_EXECUTOR) Executor iaTaskExecutor) {
        this.usuarioRepository = usuarioRepository;
        this.politicaRepository = politicaRepository;
        this.hrAssistantService = hrAssistantService;
        this.hrClasificadorService = hrClasificadorService;
        this.iaTaskExecutor = iaTaskExecutor;
    }

    /**
     * Consulta RAG al asistente. El hilo HTTP queda libre en cuanto se devuelve la promesa.
     *
     * @param mensaje pregunta del colaborador
     * @param email   correo del usuario autenticado (se pasa como String: el SecurityContext no viaja al pool)
     */
    @RegistrarTiempo(nombre = "ia.chat")
    @ResilienteIA(timeoutSegundos = 20, reintentos = 1, backoffMilis = 1500)
    @Auditable(accion = "Consulta al asistente IA (saldo de vacaciones y políticas)", modulo = "IA")
    public CompletableFuture<ChatResponseDTO> consultar(String mensaje, String email) {
        return CompletableFuture.supplyAsync(() -> {
            String datosColaborador = construirDatosColaborador(usuarioRepository.findByEmail(email), email);
            List<PoliticaEmpresa> politicas = politicaRepository.findByActivoTrue();
            String contexto = construirContextoPoliticas(politicas);
            String respuesta = hrAssistantService.chat(datosColaborador, contexto, mensaje);
            return new ChatResponseDTO(respuesta, true);
        }, iaTaskExecutor);
    }

    /** Clasificación de un texto libre en tipo de trámite, urgencia y responsable. */
    @RegistrarTiempo(nombre = "ia.clasificar")
    @ResilienteIA(timeoutSegundos = 20, reintentos = 1, backoffMilis = 1500)
    @Auditable(accion = "Clasificación automática de trámite con IA", modulo = "IA")
    public CompletableFuture<ClasificacionResponseDTO> clasificar(String texto) {
        return CompletableFuture.supplyAsync(() -> {
            String json = limpiarJson(hrClasificadorService.clasificar(texto));
            try {
                return objectMapper.readValue(json, ClasificacionResponseDTO.class);
            } catch (Exception e) {
                throw new IllegalStateException("La IA devolvió un JSON no válido", e);
            }
        }, iaTaskExecutor);
    }

    /**
     * Respuesta degradada (Graceful Degradation) con el saldo leído de PostgreSQL,
     * usada por ResilienciaAspect cuando el proveedor no responde a tiempo.
     */
    @Override
    public Object respuestaDegradada(String metodo, Object[] argumentos, Throwable causa) {
        if ("clasificar".equals(metodo)) {
            return clasificarPorPalabrasClave(argumentos.length > 0 && argumentos[0] instanceof String t ? t : "");
        }
        String email = argumentos.length > 1 && argumentos[1] instanceof String s ? s : null;
        String saldo = Optional.ofNullable(email)
                .flatMap(usuarioRepository::findByEmail)
                .map(u -> "Tu saldo actual registrado es de " + u.getDiasVacacionesDisponibles() + " días hábiles de vacaciones. ")
                .orElse("");
        return new ChatResponseDTO(
                "Nuestro asistente virtual está experimentando una alta demanda en este momento. "
                        + saldo
                        + "Para trámites urgentes, por favor contacta directamente a Talento Humano.",
                false);
    }

    /**
     * Clasificador de respaldo sin IA: reglas por palabras clave. Se usa cuando el proveedor
     * no responde (sin clave, sin saldo, timeout), para que el trámite se pueda tipificar igual.
     */
    static ClasificacionResponseDTO clasificarPorPalabrasClave(String texto) {
        String t = texto == null ? "" : java.text.Normalizer.normalize(texto.toLowerCase(), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String tipo;
        String responsable = "JEFE_DIRECTO";
        if (contiene(t, "vacacion", "descanso", "viaje", "dias libres", "feriado")) {
            tipo = "VACACIONES";
        } else if (contiene(t, "medic", "enferm", "gripe", "doctor", "cita", "reposo", "hospital", "salud", "dolor")) {
            tipo = "PERMISO_MEDICO";
        } else if (contiene(t, "reembolso", "factura", "gasto", "pague", "compra", "viatico", "devolu")) {
            tipo = "REEMBOLSO";
        } else if (contiene(t, "certificado", "constancia", "carta laboral", "ingresos")) {
            tipo = "CERTIFICADO_LABORAL";
            responsable = "ADMIN_RRHH";
        } else {
            tipo = "OTRO";
            responsable = "ADMIN_RRHH";
        }
        String urgencia = contiene(t, "urgente", "hoy", "emergencia", "ya mismo", "inmediat", "grave", "hospital")
                ? "ALTA"
                : contiene(t, "manana", "pronto", "esta semana") ? "MEDIA" : "BAJA";
        return new ClasificacionResponseDTO(tipo, urgencia, responsable,
                "Clasificado por reglas locales (asistente IA no disponible en este momento).");
    }

    private static boolean contiene(String texto, String... palabras) {
        for (String p : palabras) {
            if (texto.contains(p)) {
                return true;
            }
        }
        return false;
    }

    private static String construirDatosColaborador(Optional<Usuario> usuarioOpt, String email) {
        return usuarioOpt
                .map(u -> String.format("- Nombre: %s%n- Correo: %s%n- Saldo disponible de vacaciones: %d días hábiles%n- Rol principal: %s",
                        u.getNombreCompleto(),
                        u.getEmail(),
                        u.getDiasVacacionesDisponibles(),
                        u.getRoles().stream().map(r -> r.getNombre()).findFirst().orElse("EMPLEADO")))
                .orElse("Colaborador no encontrado en el padrón corporativo para el correo: " + email);
    }

    private static String construirContextoPoliticas(List<PoliticaEmpresa> politicas) {
        String contexto = politicas.stream()
                .map(p -> String.format("### %s (%s):%n%s", p.getTitulo(), p.getCategoria(), p.getContenido()))
                .collect(Collectors.joining("\n\n"));
        return contexto.isBlank() ? "No hay políticas adicionales registradas." : contexto;
    }

    /** Quita los bloques ```json que a veces agrega el modelo. */
    static String limpiarJson(String jsonRaw) {
        String limpio = jsonRaw == null ? "" : jsonRaw.trim();
        if (limpio.startsWith("```json")) {
            limpio = limpio.substring(7);
        } else if (limpio.startsWith("```")) {
            limpio = limpio.substring(3);
        }
        if (limpio.endsWith("```")) {
            limpio = limpio.substring(0, limpio.length() - 3);
        }
        return limpio.trim();
    }
}
