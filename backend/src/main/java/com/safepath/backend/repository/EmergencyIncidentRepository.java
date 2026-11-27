package com.safepath.backend.repository;

import com.safepath.backend.entity.EmergencyIncident;
import com.safepath.backend.enums.IncidentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EmergencyIncidentRepository extends JpaRepository<EmergencyIncident, Long> {

    List<EmergencyIncident> findByBuildingIdAndStatus(Long buildingId, IncidentStatus status);

    List<EmergencyIncident> findByStatusOrderByStartedAtDesc(IncidentStatus status);

    List<EmergencyIncident> findAllByOrderByStartedAtDesc();
}
