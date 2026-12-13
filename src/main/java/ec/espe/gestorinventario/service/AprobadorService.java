package ec.espe.gestorinventario.service;

import ec.espe.gestorinventario.entity.Rol;
import ec.espe.gestorinventario.entity.Solicitud;
import ec.espe.gestorinventario.entity.Usuario;
import ec.espe.gestorinventario.exception.ReglaNegocioException;
import ec.espe.gestorinventario.repository.UsuarioRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AprobadorService {

    private final UsuarioRepository usuarioRepository;

    public AprobadorService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    public Usuario determinarSiguienteAprobador(Solicitud solicitud) {
        Usuario empleado = solicitud.getEmpleado();

        // Si el trámite requiere jefe directo y el empleado lo tiene asignado
        if (Boolean.TRUE.equals(solicitud.getTipoSolicitud().getRequiereAprobacionJefe())
                && empleado.getJefeDirecto() != null) {
            return empleado.getJefeDirecto();
        }

        // Si no tiene jefe o no lo requiere, asignar a un Admin de RR.HH. distinto del propio empleado
        List<Usuario> todos = usuarioRepository.findAll();
        for (Usuario u : todos) {
            if (u.getId().equals(empleado.getId()) || Boolean.FALSE.equals(u.getActivo())) {
                continue;
            }
            for (Rol r : u.getRoles()) {
                if ("ROLE_ADMIN_RRHH".equals(r.getNombre())) {
                    return u;
                }
            }
        }

        // Antes se devolvía al mismo empleado, que terminaba aprobando su propia solicitud
        throw new ReglaNegocioException("No hay un aprobador disponible para esta solicitud. Contacte a Talento Humano.");
    }
}
