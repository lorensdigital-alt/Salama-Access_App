package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.web.multipart.MultipartFile;

/** Multipart upload parameters bound with @ModelAttribute. */
public record FloorPlanUploadRequest(
        @NotNull Long floorId,
        @Size(max = 150) String label,
        @Positive Integer pdfPage,
        @Positive Integer coordinateWidth,
        @Positive Integer coordinateHeight,
        @NotNull MultipartFile file
) {
}
