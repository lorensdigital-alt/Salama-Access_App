package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.Building;

import java.util.List;

public record BuildingDetailResponse(
        BuildingResponse building,
        List<FloorResponse> floors,
        List<EvacuationPointResponse> evacuationPoints
) {
    public static BuildingDetailResponse from(Building building) {
        return new BuildingDetailResponse(
                BuildingResponse.from(building),
                building.getFloors().stream().map(FloorResponse::from).toList(),
                building.getEvacuationPoints().stream().map(EvacuationPointResponse::from).toList()
        );
    }
}
