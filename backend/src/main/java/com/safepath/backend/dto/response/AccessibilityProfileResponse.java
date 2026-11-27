package com.safepath.backend.dto.response;

import com.safepath.backend.entity.AccessibilityProfile;
import com.safepath.backend.enums.AccessibilityRequirement;

import java.time.Instant;
import java.util.Set;

public record AccessibilityProfileResponse(
        Long id,
        Long userId,
        String mobilityNotes,
        String communicationNotes,
        String preferredLanguage,
        String emergencyContactName,
        String emergencyContactPhone,
        boolean requiresDesignatedAssistant,
        Set<AccessibilityRequirement> requirements,
        Instant updatedAt
) {
    public static AccessibilityProfileResponse from(AccessibilityProfile profile) {
        return new AccessibilityProfileResponse(
                profile.getId(),
                Refs.id(profile.getUser()),
                profile.getMobilityNotes(),
                profile.getCommunicationNotes(),
                profile.getPreferredLanguage(),
                profile.getEmergencyContactName(),
                profile.getEmergencyContactPhone(),
                profile.isRequiresDesignatedAssistant(),
                Set.copyOf(profile.getRequirements()),
                profile.getUpdatedAt()
        );
    }
}
