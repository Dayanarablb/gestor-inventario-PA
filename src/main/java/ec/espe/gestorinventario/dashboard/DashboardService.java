package ec.espe.gestorinventario.dashboard;

import ec.espe.gestorinventario.entity.Solicitud;
import ec.espe.gestorinventario.entity.Usuario;
import ec.espe.gestorinventario.exception.RecursoNotFoundException;
import ec.espe.gestorinventario.repository.AuditoriaLogRepository;
import ec.espe.gestorinventario.repository.SolicitudRepository;
import ec.espe.gestorinventario.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final UsuarioRepository usuarioRepository;
    private final SolicitudRepository solicitudRepository;
    private final AuditoriaLogRepository auditoriaLogRepository;

    public DashboardService(UsuarioRepository usuarioRepository,
                            SolicitudRepository solicitudRepository,
                            AuditoriaLogRepository auditoriaLogRepository) {
        this.usuarioRepository = usuarioRepository;
        this.solicitudRepository = solicitudRepository;
        this.auditoriaLogRepository = auditoriaLogRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> resumen(String email) {
        Usuario usuario = usuarioRepository.findByEmail(email)
                .orElseThrow(() -> new RecursoNotFoundException("Usuario no encontrado"));
        boolean esAdmin = tieneRol(usuario, "ROLE_ADMIN_RRHH");
        boolean esJefe = tieneRol(usuario, "ROLE_JEFE");

        List<Solicitud> propias = solicitudRepository.findByEmpleadoIdOrderByFechaCreacionDesc(usuario.getId());

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("nombre", usuario.getNombreCompleto());
        r.put("diasDisponibles", usuario.getDiasVacacionesDisponibles());
        r.put("misSolicitudes", contarPorEstado(propias));
        r.put("misSolicitudesPorTipo", contarPorTipo(propias));

        if (esJefe || esAdmin) {
            r.put("pendientesPorAprobar", solicitudRepository
                    .findByAprobadorActualIdAndEstadoOrderByFechaCreacionDesc(usuario.getId(), Solicitud.EstadoSolicitud.PENDIENTE)
                    .size());
        }
        if (esAdmin) {
            List<Solicitud> todas = solicitudRepository.findAll();
            Map<String, Object> global = new LinkedHashMap<>();
            global.put("porEstado", contarPorEstado(todas));
            global.put("porTipo", contarPorTipo(todas));
            global.put("totalUsuarios", usuarioRepository.count());
            global.put("eventosAuditoria", auditoriaLogRepository.count());
            r.put("global", global);
        }
        return r;
    }

    private static boolean tieneRol(Usuario u, String rol) {
        return u.getRoles().stream().anyMatch(r -> rol.equals(r.getNombre()));
    }

    private static Map<String, Long> contarPorEstado(List<Solicitud> solicitudes) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (Solicitud.EstadoSolicitud e : Solicitud.EstadoSolicitud.values()) {
            m.put(e.name(), 0L);
        }
        solicitudes.forEach(s -> m.merge(s.getEstado().name(), 1L, Long::sum));
        m.put("TOTAL", (long) solicitudes.size());
        return m;
    }

    private static Map<String, Long> contarPorTipo(List<Solicitud> solicitudes) {
        return solicitudes.stream().collect(Collectors.groupingBy(
                s -> s.getTipoSolicitud().getNombre(), TreeMap::new, Collectors.counting()));
    }

}
