package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.LocationProvenance;
import jakarta.validation.constraints.Size;

public record GuidanceSosRequest(
        LocationProvenance provenance,
        @Size(max = 500) String locationNote,
        @Size(max = 2000) String notes
) {
}
