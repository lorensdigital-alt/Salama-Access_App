package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.enums.IncidentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EmergencyIncidentRepository extends JpaRepository<EmergencyIncident, Long> {

    List<EmergencyIncident> findByBuildingIdAndStatus(Long buildingId, IncidentStatus status);

    List<EmergencyIncident> findByStatusOrderByStartedAtDesc(IncidentStatus status);

    List<EmergencyIncident> findAllByOrderByStartedAtDesc();
}
