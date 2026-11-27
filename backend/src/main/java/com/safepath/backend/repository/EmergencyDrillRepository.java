package com.safepath.backend.repository;

import com.safepath.backend.entity.EmergencyDrill;
import com.safepath.backend.enums.DrillStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EmergencyDrillRepository extends JpaRepository<EmergencyDrill, Long> {

    List<EmergencyDrill> findByBuildingIdAndStatus(Long buildingId, DrillStatus status);
}
