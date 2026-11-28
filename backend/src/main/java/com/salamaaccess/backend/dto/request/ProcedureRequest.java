package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.IncidentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ProcedureRequest(
        @NotNull IncidentType incidentType,
        @Size(max = 500) String sourceReference,
        @NotBlank @Size(max = 4000) String approvedInstructions,
        @Size(max = 4000) String accessibleRoutePolicy,
        @Size(max = 4000) String assistedEvacuationProcedure,
        @Size(max = 4000) String refugeProcedure,
        @Size(max = 4000) String shelterProcedure,
        @Size(max = 4000) String prohibitedActions,
        Boolean evacuationAllowed
) {
}
