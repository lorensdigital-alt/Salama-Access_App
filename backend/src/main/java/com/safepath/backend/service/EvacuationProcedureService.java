package com.safepath.backend.service;

import com.safepath.backend.dto.request.ProcedureRequest;
import com.safepath.backend.dto.response.ProcedureResponse;
import com.safepath.backend.entity.Building;
import com.safepath.backend.entity.EvacuationProcedure;
import com.safepath.backend.entity.User;
import com.safepath.backend.enums.IncidentType;
import com.safepath.backend.enums.ProcedureStatus;
import com.safepath.backend.exception.ConflictException;
import com.safepath.backend.exception.ResourceNotFoundException;
import com.safepath.backend.repository.EvacuationProcedureRepository;
import com.safepath.backend.security.SafePathUserDetails;
import com.safepath.backend.service.HashUtil;
import com.safepath.backend.websocket.RealtimeEvent;
import com.safepath.backend.websocket.RealtimeEventService;
import com.safepath.backend.websocket.RealtimeEventType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Administrator-authored structured procedures used by the decision engine. */
@Service
public class EvacuationProcedureService {

    private final EvacuationProcedureRepository repository;
    private final BuildingAccessService accessService;
    private final CurrentUserService currentUserService;
    private final RealtimeEventService realtimeEventService;

    public EvacuationProcedureService(EvacuationProcedureRepository repository,
                                      BuildingAccessService accessService,
                                      CurrentUserService currentUserService,
                                      RealtimeEventService realtimeEventService) {
        this.repository = repository;
        this.accessService = accessService;
        this.currentUserService = currentUserService;
        this.realtimeEventService = realtimeEventService;
    }

    @Transactional
    public ProcedureResponse create(SafePathUserDetails principal, Long buildingId, ProcedureRequest request) {
        Building building = accessService.requireAdminBuilding(principal, buildingId);
        EvacuationProcedure procedure = new EvacuationProcedure();
        procedure.setBuilding(building);
        procedure.setVersion(nextVersion(buildingId, request.incidentType()));
        apply(procedure, request);
        procedure.setStatus(ProcedureStatus.DRAFT);
        return ProcedureResponse.from(repository.save(procedure));
    }

    @Transactional
    public ProcedureResponse update(SafePathUserDetails principal, Long buildingId,
                                    Long procedureId, ProcedureRequest request) {
        User actor = currentUserService.require(principal);
        accessService.requireAdminBuilding(principal, buildingId);
        EvacuationProcedure procedure = require(procedureId);
        if (!procedure.getBuilding().getId().equals(buildingId)) {
            throw new ResourceNotFoundException("Evacuation procedure", procedureId);
        }
        if (procedure.getStatus() != ProcedureStatus.DRAFT) {
            throw new ConflictException("Only a DRAFT procedure can be edited; approve a new version instead");
        }
        apply(procedure, request);
        return ProcedureResponse.from(repository.save(procedure));
    }

    @Transactional
    public ProcedureResponse approve(SafePathUserDetails principal, Long procedureId) {
        User actor = currentUserService.require(principal);
        EvacuationProcedure procedure = require(procedureId);
        accessService.requireAdmin(actor, procedure.getBuilding());
        if (procedure.getStatus() == ProcedureStatus.APPROVED) {
            throw new ConflictException("This procedure version is already approved");
        }
        repository.findByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
                        procedure.getBuilding().getId(), procedure.getIncidentType(), ProcedureStatus.APPROVED)
                .forEach(previous -> {
                    previous.setStatus(ProcedureStatus.ARCHIVED);
                    repository.save(previous);
                });
        procedure.setStatus(ProcedureStatus.APPROVED);
        procedure.setApprovedBy(actor);
        procedure.setApprovedAt(Instant.now());
        ProcedureResponse response = ProcedureResponse.from(repository.save(procedure));
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.FLOOR_PLAN_APPROVED,
                null,
                procedure.getBuilding().getId(),
                procedure.getId(),
                procedure.getStatus().name(),
                null,
                "Evacuation procedure " + procedure.getIncidentType() + " v" + procedure.getVersion()
                        + " approved for " + procedure.getBuilding().getName() + "."));
        return response;
    }

    @Transactional(readOnly = true)
    public List<ProcedureResponse> list(SafePathUserDetails principal, Long buildingId) {
        accessService.requireAdminBuilding(principal, buildingId);
        return repository.findByBuildingIdOrderByIncidentTypeAscVersionDesc(buildingId).stream()
                .map(ProcedureResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<EvacuationProcedure> findApproved(Long buildingId, IncidentType incidentType) {
        return repository.findFirstByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
                buildingId, incidentType, ProcedureStatus.APPROVED);
    }

    private void apply(EvacuationProcedure procedure, ProcedureRequest request) {
        procedure.setIncidentType(request.incidentType());
        procedure.setSourceReference(request.sourceReference());
        procedure.setApprovedInstructions(request.approvedInstructions().trim());
        procedure.setAccessibleRoutePolicy(request.accessibleRoutePolicy());
        procedure.setAssistedEvacuationProcedure(request.assistedEvacuationProcedure());
        procedure.setRefugeProcedure(request.refugeProcedure());
        procedure.setShelterProcedure(request.shelterProcedure());
        procedure.setProhibitedActions(request.prohibitedActions());
        procedure.setEvacuationAllowed(request.evacuationAllowed() == null || request.evacuationAllowed());
        procedure.setContentSha256(hash(request));
    }

    private String hash(ProcedureRequest request) {
        return HashUtil.sha256(String.join("|",
                request.incidentType().name(),
                nullToEmpty(request.approvedInstructions()),
                nullToEmpty(request.accessibleRoutePolicy()),
                nullToEmpty(request.assistedEvacuationProcedure()),
                nullToEmpty(request.refugeProcedure()),
                nullToEmpty(request.shelterProcedure()),
                nullToEmpty(request.prohibitedActions()),
                String.valueOf(request.evacuationAllowed() == null || request.evacuationAllowed())));
    }

    private int nextVersion(Long buildingId, IncidentType type) {
        return repository.findByBuildingIdOrderByIncidentTypeAscVersionDesc(buildingId).stream()
                .filter(procedure -> procedure.getIncidentType() == type)
                .mapToInt(EvacuationProcedure::getVersion)
                .max().orElse(0) + 1;
    }

    private EvacuationProcedure require(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Evacuation procedure", id));
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
