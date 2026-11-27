package com.safepath.backend.dto.request;

import com.safepath.backend.enums.AccessibilityRequirement;
import com.safepath.backend.enums.PriorityLevel;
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
