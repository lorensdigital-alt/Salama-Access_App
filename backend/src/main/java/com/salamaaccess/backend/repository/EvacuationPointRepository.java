package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.EvacuationPoint;
import com.salamaaccess.backend.enums.EvacuationPointType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EvacuationPointRepository extends JpaRepository<EvacuationPoint, Long> {

    List<EvacuationPoint> findByBuildingId(Long buildingId);

    List<EvacuationPoint> findByBuildingIdAndPointType(Long buildingId, EvacuationPointType pointType);

    Optional<EvacuationPoint> findByIdAndBuildingId(Long id, Long buildingId);

    Optional<EvacuationPoint> findByBuildingIdAndNameIgnoreCase(Long buildingId, String name);
}
