package com.safepath.backend.dto.response;

import com.safepath.backend.entity.Floor;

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
