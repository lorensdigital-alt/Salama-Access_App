package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.EvacuationPoint;
import com.salamaaccess.backend.enums.EvacuationPointType;

import java.math.BigDecimal;

public record EvacuationPointResponse(
        Long id,
        Long buildingId,
        Long floorId,
        String name,
        EvacuationPointType pointType,
        String description,
        BigDecimal latitude,
        BigDecimal longitude,
        boolean wheelchairAccessible,
        Integer capacity,
        String instructions
) {
    public static EvacuationPointResponse from(EvacuationPoint point) {
        return new EvacuationPointResponse(
                point.getId(),
                Refs.id(point.getBuilding()),
                Refs.id(point.getFloor()),
                point.getName(),
                point.getPointType(),
                point.getDescription(),
                point.getLatitude(),
                point.getLongitude(),
                point.isWheelchairAccessible(),
                point.getCapacity(),
                point.getInstructions()
        );
    }
}
