package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.Floor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FloorRepository extends JpaRepository<Floor, Long> {

    List<Floor> findByBuildingIdOrderByFloorNumberAsc(Long buildingId);

    Optional<Floor> findByIdAndBuildingId(Long id, Long buildingId);

    boolean existsByBuildingIdAndFloorNumber(Long buildingId, Integer floorNumber);
}
