package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.EmergencyDrill;
import com.salamaaccess.backend.enums.DrillStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EmergencyDrillRepository extends JpaRepository<EmergencyDrill, Long> {

    List<EmergencyDrill> findByBuildingIdAndStatus(Long buildingId, DrillStatus status);
}
