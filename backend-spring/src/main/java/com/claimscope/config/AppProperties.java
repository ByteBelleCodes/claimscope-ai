package com.claimscope.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Jwt jwt,
        Ai ai,
        Cors cors,
        Rabbit rabbit
) {
    public record Jwt(String secret, long expirationMs) {}
    public record Ai(String baseUrl) {}
    public record Cors(String allowedOrigins) {}
    public record Rabbit(
            boolean enabled,
            String exchange,
            String dlx,
            String triageRequestQueue,
            String triageRequestRoutingKey,
            String triageResultQueue,
            String triageResultRoutingKey,
            String triageDlq
    ) {}
}
