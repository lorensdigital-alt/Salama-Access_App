package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.ProcedureStatus;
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
