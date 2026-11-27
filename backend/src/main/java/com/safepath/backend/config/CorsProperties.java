package com.safepath.backend.config;

import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

@Validated
@ConfigurationProperties(prefix = "safepath.cors")
public record CorsProperties(
        @NotEmpty List<String> allowedOrigins
) {
}
