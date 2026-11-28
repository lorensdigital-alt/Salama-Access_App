package com.salamaaccess.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Feature switches for the deterministic evacuation guidance increment.
 */
@ConfigurationProperties(prefix = "salamaaccess.guidance")
public record GuidanceProperties(
        boolean enabled,
        String sensorMode,
        boolean demoGuidanceEnabled
) {
    public GuidanceProperties {
        if (sensorMode == null || sensorMode.isBlank()) {
            sensorMode = "SIMULATED";
        }
    }
}
