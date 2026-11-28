package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.VerificationStatus;

import java.time.Instant;

public record NavigationEdgeResponse(
        Long id,
        Long floorPlanId,
        Long fromNodeId,
        Long toNodeId,
        Double distanceMeters,
        ConnectionType connectionType,
        boolean bidirectional,
        boolean wheelchairAccessible,
        boolean stepFree,
        boolean requiresAssistance,
        boolean ordinaryLift,
        VerificationStatus verificationStatus,
        ApprovalStatus approvalStatus,
        HazardStatus hazardStatus,
        String description,
        Instant verifiedAt,
        Instant approvedAt
) {
    public static NavigationEdgeResponse from(NavigationEdge edge) {
        return new NavigationEdgeResponse(
                edge.getId(),
                Refs.id(edge.getFloorPlan()),
                Refs.id(edge.getFromNode()),
                Refs.id(edge.getToNode()),
                edge.getDistanceMeters(),
                edge.getConnectionType(),
                edge.isBidirectional(),
                edge.isWheelchairAccessible(),
                edge.isStepFree(),
                edge.isRequiresAssistance(),
                edge.isOrdinaryLift(),
                edge.getVerificationStatus(),
                edge.getApprovalStatus(),
                edge.getHazardStatus(),
                edge.getDescription(),
                edge.getVerifiedAt(),
                edge.getApprovedAt()
        );
    }
}
