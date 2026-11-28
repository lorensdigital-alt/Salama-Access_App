package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FloorPlanRepository extends JpaRepository<FloorPlan, Long> {

    List<FloorPlan> findByFloorIdOrderByVersionDesc(Long floorId);

    List<FloorPlan> findByFloorIdAndStatusOrderByVersionDesc(Long floorId, FloorPlanStatus status);

    Optional<FloorPlan> findFirstByFloorIdAndStatusOrderByVersionDesc(Long floorId, FloorPlanStatus status);

    Optional<FloorPlan> findByFloorIdAndActiveTrue(Long floorId);

    boolean existsByFloorIdAndVersion(Long floorId, int version);

    boolean existsByStorageKey(String storageKey);
}
