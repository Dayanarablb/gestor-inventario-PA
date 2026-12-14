package ec.espe.gestorinventario.dashboard;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    /** Indicadores del panel principal según el rol del usuario autenticado. */
    @GetMapping("/resumen")
    public Map<String, Object> resumen(Authentication auth) {
        return dashboardService.resumen(auth.getName());
    }
}
