package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.AccessibilityRequirement;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record AccessibilityProfileRequest(
        @Size(max = 2000) String mobilityNotes,
        @Size(max = 2000) String communicationNotes,
        @Size(max = 40) String preferredLanguage,
        @Size(max = 150) String emergencyContactName,
        @Size(max = 32) String emergencyContactPhone,
        boolean requiresDesignatedAssistant,
        @NotNull @Size(max = 7) Set<@NotNull AccessibilityRequirement> requirements
) {
}
