package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.Floor;

public record FloorResponse(
        Long id,
        Long buildingId,
        Integer floorNumber,
        String label,
        Integer accessibleExitCount,
        String notes,
        String floorPlanReference
) {
    public static FloorResponse from(Floor floor) {
        return new FloorResponse(
                floor.getId(),
                Refs.id(floor.getBuilding()),
                floor.getFloorNumber(),
                floor.getLabel(),
                floor.getAccessibleExitCount(),
                floor.getNotes(),
                floor.getFloorPlanReference()
        );
    }
}
