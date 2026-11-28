package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.GuidanceRoute;
import com.salamaaccess.backend.entity.GuidanceStep;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

public record GuidanceRouteResponse(
        Long id,
        Long sessionId,
        Long floorPlanId,
        int routeVersion,
        String status,
        Double totalDistanceMeters,
        String destinationLabel,
        String routeSha256,
        String warnings,
        Instant calculatedAt,
        List<GuidanceStepResponse> steps
) {
    public static GuidanceRouteResponse from(GuidanceRoute route) {
        List<GuidanceStepResponse> steps = route.getSteps().stream()
                .sorted(Comparator.comparingInt(GuidanceStep::getStepNumber))
                .map(GuidanceStepResponse::from)
                .toList();
        return new GuidanceRouteResponse(
                route.getId(),
                Refs.id(route.getSession()),
                Refs.id(route.getFloorPlan()),
                route.getRouteVersion(),
                route.getStatus(),
                route.getTotalDistanceMeters(),
                route.getDestinationLabel(),
                route.getRouteSha256(),
                route.getWarnings(),
                route.getCalculatedAt(),
                steps
        );
    }
}
