package com.safepath.backend.repository;

import com.safepath.backend.entity.EvacuationProcedure;
import com.safepath.backend.enums.IncidentType;
import com.safepath.backend.enums.ProcedureStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EvacuationProcedureRepository extends JpaRepository<EvacuationProcedure, Long> {

    List<EvacuationProcedure> findByBuildingIdOrderByIncidentTypeAscVersionDesc(Long buildingId);

    List<EvacuationProcedure> findByBuildingIdAndStatusOrderByIncidentTypeAsc(Long buildingId, ProcedureStatus status);

    Optional<EvacuationProcedure> findFirstByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
            Long buildingId, IncidentType incidentType, ProcedureStatus status);

    List<EvacuationProcedure> findByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
            Long buildingId, IncidentType incidentType, ProcedureStatus status);
}
