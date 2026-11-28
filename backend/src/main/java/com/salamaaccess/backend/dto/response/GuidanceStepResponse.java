package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.GuidanceStep;

public record GuidanceStepResponse(
        Long id,
        Long routeId,
        Long fromNodeId,
        Long toNodeId,
        Long edgeId,
        int stepNumber,
        String instruction,
        Double distanceMeters,
        boolean accessible,
        String warnings
) {
    public static GuidanceStepResponse from(GuidanceStep step) {
        return new GuidanceStepResponse(
                step.getId(),
                Refs.id(step.getRoute()),
                Refs.id(step.getFromNode()),
                Refs.id(step.getToNode()),
                Refs.id(step.getEdge()),
                step.getStepNumber(),
                step.getInstruction(),
                step.getDistanceMeters(),
                step.isAccessible(),
                step.getWarnings()
        );
    }
}
