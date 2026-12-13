package ec.espe.gestorinventario.controller;

import ec.espe.gestorinventario.dto.response.ChatResponseDTO;
import ec.espe.gestorinventario.service.IaConsultaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Verifica que /api/ia/chat es asíncrono: la petición se inicia (asyncStarted) y la respuesta
 * llega después mediante asyncDispatch, cuando el CompletableFuture termina.
 */
class IaControllerTest {

    private IaConsultaService iaConsultaService;
    private MockMvc mockMvc;
    private final UsernamePasswordAuthenticationToken empleado = new UsernamePasswordAuthenticationToken(
            "empleado@empresa.com", null, List.of(new SimpleGrantedAuthority("ROLE_EMPLEADO")));

    @BeforeEach
    void setUp() {
        iaConsultaService = mock(IaConsultaService.class);
        mockMvc = MockMvcBuilders.standaloneSetup(new IaController(iaConsultaService)).build();
    }

    @Test
    void chatEsAsincronoYDevuelveLaRespuestaDelModelo() throws Exception {
        when(iaConsultaService.consultar("Hola", "empleado@empresa.com"))
                .thenReturn(CompletableFuture.completedFuture(new ChatResponseDTO("Respuesta simulada", true)));

        MvcResult inicio = mockMvc.perform(post("/api/ia/chat")
                        .principal(empleado)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mensaje\":\"Hola\"}"))
                .andExpect(request().asyncStarted())
                .andReturn();

        mockMvc.perform(asyncDispatch(inicio))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.respuesta").value("Respuesta simulada"))
                .andExpect(jsonPath("$.tieneContextoPoliticas").value(true));
    }

    @Test
    void chatConMensajeVacioDevuelve400() throws Exception {
        mockMvc.perform(post("/api/ia/chat")
                        .principal(empleado)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mensaje\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void clasificarDevuelve503SiLaIaFalla() throws Exception {
        when(iaConsultaService.clasificar("Necesito vacaciones"))
                .thenReturn(CompletableFuture.failedFuture(new IllegalStateException("caída")));

        MvcResult inicio = mockMvc.perform(post("/api/ia/clasificar")
                        .principal(empleado)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"texto\":\"Necesito vacaciones\"}"))
                .andExpect(request().asyncStarted())
                .andReturn();

        mockMvc.perform(asyncDispatch(inicio))
                .andExpect(status().isServiceUnavailable());
    }
}
