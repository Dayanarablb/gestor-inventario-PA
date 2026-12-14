package ec.espe.gestorinventario.dashboard;

import ec.espe.gestorinventario.dto.response.UsuarioResponseDTO;
import ec.espe.gestorinventario.interceptor.annotation.RequiereRol;
import ec.espe.gestorinventario.repository.UsuarioRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioRepository usuarioRepository;

    public UsuarioController(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    /** Directorio de colaboradores (solo administración de RR.HH.). Altas: POST /api/auth/register. */
    @GetMapping
    @RequiereRol({"ROLE_ADMIN_RRHH"})
    @Transactional(readOnly = true)
    public List<UsuarioResponseDTO> listar() {
        return usuarioRepository.findAll().stream()
                .sorted(Comparator.comparing(u -> u.getNombreCompleto().toLowerCase()))
                .map(UsuarioResponseDTO::fromEntity)
                .toList();
    }
}
