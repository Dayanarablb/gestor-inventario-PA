package ec.espe.gestorinventario.service;

import ec.espe.gestorinventario.dto.response.ClasificacionResponseDTO;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Clasificador por palabras clave que se usa cuando la IA no está disponible. */
class ClasificadorRespaldoTest {

    @Test
    void detectaVacaciones() {
        ClasificacionResponseDTO r = IaConsultaService.clasificarPorPalabrasClave("Quiero pedir mis vacaciones en enero");
        assertEquals("VACACIONES", r.tipoSolicitud());
        assertEquals("JEFE_DIRECTO", r.responsableAsignado());
    }

    @Test
    void detectaPermisoMedicoUrgenteConTildes() {
        ClasificacionResponseDTO r = IaConsultaService.clasificarPorPalabrasClave("Me enfermé con gripe, el médico me dio reposo hoy");
        assertEquals("PERMISO_MEDICO", r.tipoSolicitud());
        assertEquals("ALTA", r.nivelUrgencia());
    }

    @Test
    void textoDesconocidoVaARrhh() {
        ClasificacionResponseDTO r = IaConsultaService.clasificarPorPalabrasClave("Tengo una duda general");
        assertEquals("OTRO", r.tipoSolicitud());
        assertEquals("ADMIN_RRHH", r.responsableAsignado());
    }
}
