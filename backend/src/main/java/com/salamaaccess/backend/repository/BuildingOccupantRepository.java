package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.BuildingOccupant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BuildingOccupantRepository extends JpaRepository<BuildingOccupant, Long> {

    Optional<BuildingOccupant> findByBuildingIdAndUserId(Long buildingId, Long userId);

    List<BuildingOccupant> findByBuildingIdOrderByCreatedAtAsc(Long buildingId);

    List<BuildingOccupant> findByBuildingIdAndFloorIdOrderByCreatedAtAsc(Long buildingId, Long floorId);

    List<BuildingOccupant> findByBuildingIdAndFloorIsNullOrderByCreatedAtAsc(Long buildingId);

    List<BuildingOccupant> findByUserIdOrderByCreatedAtDesc(Long userId);

    boolean existsByBuildingIdAndUserId(Long buildingId, Long userId);
}
