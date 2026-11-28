package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.VerificationStatus;

import java.time.Instant;

public record NavigationNodeResponse(
        Long id,
        Long floorPlanId,
        Long evacuationPointId,
        String label,
        NavigationNodeType nodeType,
        Double relativeX,
        Double relativeY,
        boolean traversable,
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
    public static NavigationNodeResponse from(NavigationNode node) {
        return new NavigationNodeResponse(
                node.getId(),
                Refs.id(node.getFloorPlan()),
                Refs.id(node.getEvacuationPoint()),
                node.getLabel(),
                node.getNodeType(),
                node.getRelativeX(),
                node.getRelativeY(),
                node.isTraversable(),
                node.isWheelchairAccessible(),
                node.isStepFree(),
                node.isRequiresAssistance(),
                node.isOrdinaryLift(),
                node.getVerificationStatus(),
                node.getApprovalStatus(),
                node.getHazardStatus(),
                node.getDescription(),
                node.getVerifiedAt(),
                node.getApprovedAt()
        );
    }
}
