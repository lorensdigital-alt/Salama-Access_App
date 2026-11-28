package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.OccupantLocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OccupantLocationRepository extends JpaRepository<OccupantLocation, Long> {

    Optional<OccupantLocation> findFirstByOccupantIdAndCurrentTrueOrderByCapturedAtDesc(Long occupantId);

    List<OccupantLocation> findByOccupantIdOrderByCapturedAtDesc(Long occupantId);

    List<OccupantLocation> findByFloorIdAndCurrentTrue(Long floorId);
}
