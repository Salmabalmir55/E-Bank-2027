package net.balmir.ebankservice;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** L'API n'est plus ouverte: jeton de conseiller ou cle de service obligatoires. */
@SpringBootTest
@AutoConfigureMockMvc
class EbankSecurityTest {

    @Autowired MockMvc mvc;
    @MockitoBean JwtDecoder jwtDecoder;

    @Test
    void sansJetonNiCleLAccesEstRefuse() throws Exception {
        mvc.perform(get("/accounts")).andExpect(status().isUnauthorized());
    }

    @Test
    void unClientSimpleNAPasAcces() throws Exception {
        mvc.perform(get("/accounts").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CLIENT"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void leConseillerALAcces() throws Exception {
        mvc.perform(get("/accounts").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADVISOR"))))
                .andExpect(status().isOk());
    }

    @Test
    void unClientVoitSesComptesGraceAuClaimCustomerId() throws Exception {
        mvc.perform(get("/accounts/mine").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CLIENT"))
                        .jwt(j -> j.claim("customer_id", 1))))
                .andExpect(status().isOk());
        // sans customer_id le compte n'est relie a aucun client: refus
        mvc.perform(get("/accounts/mine").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CLIENT"))))
                .andExpect(status().isForbidden());
        // le conseiller n'a pas de comptes personnels
        mvc.perform(get("/accounts/mine").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADVISOR"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void laCleDeServiceDonneAcces() throws Exception {
        mvc.perform(get("/accounts").header("X-Service-Key", "test-service-key")).andExpect(status().isOk());
        mvc.perform(get("/accounts").header("X-Service-Key", "mauvaise-cle")).andExpect(status().isUnauthorized());
    }

    @Test
    void leServeurMcpExigeLaCleDeService() throws Exception {
        mvc.perform(get("/mcp").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADVISOR"))))
                .andExpect(status().isForbidden());
    }
}
