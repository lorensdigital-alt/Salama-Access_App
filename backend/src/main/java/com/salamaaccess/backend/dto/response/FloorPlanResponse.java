package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.enums.FloorPlanFileType;
import com.salamaaccess.backend.enums.FloorPlanStatus;

import java.time.Instant;

public record FloorPlanResponse(
        Long id,
        Long floorId,
        Long buildingId,
        int version,
        String label,
        FloorPlanFileType fileType,
        String contentType,
        String originalFilename,
        long fileSize,
        int coordinateWidth,
        int coordinateHeight,
        Integer pdfPage,
        String contentSha256,
        FloorPlanStatus status,
        String verificationNotes,
        String approvalNotes,
        String approvedGraphSha256,
        Long uploadedById,
        Long approvedById,
        Instant uploadedAt,
        Instant verifiedAt,
        Instant approvedAt,
        Instant retiredAt,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static FloorPlanResponse from(FloorPlan plan) {
        return new FloorPlanResponse(
                plan.getId(),
                Refs.id(plan.getFloor()),
                Refs.id(plan.getFloor().getBuilding()),
                plan.getVersion(),
                plan.getLabel(),
                plan.getFileType(),
                plan.getContentType(),
                plan.getOriginalFilename(),
                plan.getFileSize(),
                plan.getCoordinateWidth(),
                plan.getCoordinateHeight(),
                plan.getPdfPage(),
                plan.getContentSha256(),
                plan.getStatus(),
                plan.getVerificationNotes(),
                plan.getApprovalNotes(),
                plan.getApprovedGraphSha256(),
                Refs.id(plan.getUploadedBy()),
                Refs.id(plan.getApprovedBy()),
                plan.getUploadedAt(),
                plan.getVerifiedAt(),
                plan.getApprovedAt(),
                plan.getRetiredAt(),
                plan.isActive(),
                plan.getCreatedAt(),
                plan.getUpdatedAt()
        );
    }
}
