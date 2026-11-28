package com.salamaaccess.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Local file storage settings for uploaded floor plans. Uploaded files are
 * untrusted input and are never served from a public static directory.
 */
@ConfigurationProperties(prefix = "salamaaccess.floor-plans")
public record FloorPlanStorageProperties(
        String dir,
        long maxBytes,
        int pdfRenderDpi
) {
    public FloorPlanStorageProperties {
        if (dir == null || dir.isBlank()) {
            dir = "/tmp/salamaaccess/floor-plans";
        }
        if (maxBytes <= 0) {
            maxBytes = 15_728_640L;
        }
        if (pdfRenderDpi <= 0) {
            pdfRenderDpi = 110;
        }
    }
}
