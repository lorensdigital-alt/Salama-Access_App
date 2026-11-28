package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.PriorityLevel;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record AssistanceRequestCreateRequest(
        Long floorId,
        Long evacuationPointId,
        @NotNull PriorityLevel priority,
        @Size(max = 500) String locationNote,
        @Size(max = 2000) String notes,
        @NotNull @Size(max = 7) Set<@NotNull AccessibilityRequirement> requirements
) {
}
