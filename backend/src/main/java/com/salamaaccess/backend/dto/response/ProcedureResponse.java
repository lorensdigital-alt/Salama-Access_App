package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.ProcedureStatus;

import java.time.Instant;

public record ProcedureResponse(
        Long id,
        Long buildingId,
        Long approvedById,
        IncidentType incidentType,
        ProcedureStatus status,
        int version,
        boolean evacuationAllowed,
        String approvedInstructions,
        String accessibleRoutePolicy,
        String assistedEvacuationProcedure,
        String refugeProcedure,
        String shelterProcedure,
        String prohibitedActions,
        String sourceReference,
        String contentSha256,
        Instant approvedAt
) {
    public static ProcedureResponse from(EvacuationProcedure procedure) {
        return new ProcedureResponse(
                procedure.getId(),
                Refs.id(procedure.getBuilding()),
                Refs.id(procedure.getApprovedBy()),
                procedure.getIncidentType(),
                procedure.getStatus(),
                procedure.getVersion(),
                procedure.isEvacuationAllowed(),
                procedure.getApprovedInstructions(),
                procedure.getAccessibleRoutePolicy(),
                procedure.getAssistedEvacuationProcedure(),
                procedure.getRefugeProcedure(),
                procedure.getShelterProcedure(),
                procedure.getProhibitedActions(),
                procedure.getSourceReference(),
                procedure.getContentSha256(),
                procedure.getApprovedAt()
        );
    }
}
