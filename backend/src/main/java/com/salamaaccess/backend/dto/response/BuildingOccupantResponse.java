package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;

import java.time.Instant;
import java.util.Set;

public record BuildingOccupantResponse(
        Long id,
        Long userId,
        String firstName,
        String lastName,
        String email,
        String phone,
        Long floorId,
        String floorLabel,
        String unitLabel,
        Double mapX,
        Double mapY,
        boolean requiresDesignatedAssistant,
        Set<AccessibilityRequirement> requirements,
        String mobilityNotes,
        String communicationNotes,
        Instant registeredAt
) {
    public static BuildingOccupantResponse from(BuildingOccupant occupant) {
        User user = occupant.getUser();
        AccessibilityProfile profile = user.getAccessibilityProfile();
        return new BuildingOccupantResponse(
                occupant.getId(),
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getPhone(),
                Refs.id(occupant.getFloor()),
                occupant.getFloor() == null ? null : occupant.getFloor().getLabel(),
                occupant.getUnitLabel(),
                occupant.getMapX(),
                occupant.getMapY(),
                profile != null && profile.isRequiresDesignatedAssistant(),
                profile == null ? Set.of() : Set.copyOf(profile.getRequirements()),
                profile == null ? null : profile.getMobilityNotes(),
                profile == null ? null : profile.getCommunicationNotes(),
                occupant.getCreatedAt()
        );
    }
}
