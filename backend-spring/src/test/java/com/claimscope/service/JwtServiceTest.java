package com.claimscope.service;

import com.claimscope.config.AppProperties;
import com.claimscope.security.JwtService;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    @Test
    void generatesAndValidatesTokenWithRoleClaim() {
        AppProperties props = new AppProperties(
                new AppProperties.Jwt("UnitTestSecretKeyForClaimScopeAtLeast32BytesLong!!", 3600000L),
                new AppProperties.Ai("http://localhost:8000"),
                new AppProperties.Cors("http://localhost:5173"),
                new AppProperties.Rabbit(false, "ex", "dlx", "q1", "r1", "q2", "r2", "dlq")
        );
        JwtService jwtService = new JwtService(props);

        String token = jwtService.generateToken("adjuster@claimscope.ai", "ADJUSTER", 42L);
        assertThat(jwtService.extractEmail(token)).isEqualTo("adjuster@claimscope.ai");
        assertThat(jwtService.isTokenValid(token, "adjuster@claimscope.ai")).isTrue();
        assertThat(jwtService.isTokenValid(token, "other@claimscope.ai")).isFalse();
        assertThat(jwtService.parseClaims(token).get("role", String.class)).isEqualTo("ADJUSTER");
    }
}
