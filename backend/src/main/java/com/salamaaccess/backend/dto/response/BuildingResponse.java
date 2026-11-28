package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.Building;

import java.math.BigDecimal;
import java.time.Instant;

public record BuildingResponse(
        Long id,
        String name,
        String addressLine,
        String city,
        String region,
        String postalCode,
        String country,
        BigDecimal latitude,
        BigDecimal longitude,
        String description,
        String evacuationInformation,
        Long administratorId,
        Instant createdAt,
        Instant updatedAt
) {
    public static BuildingResponse from(Building building) {
        return new BuildingResponse(
                building.getId(),
                building.getName(),
                building.getAddressLine(),
                building.getCity(),
                building.getRegion(),
                building.getPostalCode(),
                building.getCountry(),
                building.getLatitude(),
                building.getLongitude(),
                building.getDescription(),
                building.getEvacuationInformation(),
                Refs.id(building.getAdministrator()),
                building.getCreatedAt(),
                building.getUpdatedAt()
        );
    }
}
