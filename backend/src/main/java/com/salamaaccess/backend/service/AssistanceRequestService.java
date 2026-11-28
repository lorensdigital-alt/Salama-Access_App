package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.AssistanceRequestCreateRequest;
import com.salamaaccess.backend.dto.request.AssistanceNotesUpdateRequest;
import com.salamaaccess.backend.dto.request.AssistanceStatusUpdateRequest;
import com.salamaaccess.backend.dto.response.AssistanceRequestResponse;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.EvacuationPoint;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.IncidentUpdate;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.UpdateType;
import com.salamaaccess.backend.exception.ConflictException;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.AssistanceRequestRepository;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.EmergencyIncidentRepository;
import com.salamaaccess.backend.repository.EvacuationPointRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class AssistanceRequestService {

    private final AssistanceRequestRepository assistanceRequestRepository;
    private final EmergencyIncidentRepository incidentRepository;
    private final FloorRepository floorRepository;
    private final EvacuationPointRepository evacuationPointRepository;
    private final BuildingOccupantRepository buildingOccupantRepository;
    private final RealtimeEventService realtimeEventService;
    private final CurrentUserService currentUserService;

    public AssistanceRequestService(AssistanceRequestRepository assistanceRequestRepository,
                                    EmergencyIncidentRepository incidentRepository,
                                    FloorRepository floorRepository,
                                    EvacuationPointRepository evacuationPointRepository,
                                    BuildingOccupantRepository buildingOccupantRepository,
                                    RealtimeEventService realtimeEventService,
                                    CurrentUserService currentUserService) {
        this.assistanceRequestRepository = assistanceRequestRepository;
        this.incidentRepository = incidentRepository;
        this.floorRepository = floorRepository;
        this.evacuationPointRepository = evacuationPointRepository;
        this.buildingOccupantRepository = buildingOccupantRepository;
        this.realtimeEventService = realtimeEventService;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public AssistanceRequestResponse create(SalamaAccessUserDetails principal,
                                            Long incidentId,
                                            AssistanceRequestCreateRequest request) {
        User requester = currentUserService.require(principal);
        EmergencyIncident incident = requireIncident(incidentId);
        if (incident.getStatus() != IncidentStatus.ACTIVE) {
            throw new ConflictException("Assistance requests can only be created for an ACTIVE emergency");
        }
        if (assistanceRequestRepository.existsByIncidentIdAndRequesterId(incidentId, requester.getId())) {
            throw new ConflictException("You already have an assistance request for this incident");
        }

        Long buildingId = incident.getBuilding().getId();
        BuildingOccupant occupancy = buildingOccupantRepository
                .findByBuildingIdAndUserId(buildingId, requester.getId())
                .orElse(null);
        Long requestedFloorId = request.floorId() != null
                ? request.floorId()
                : occupancy == null || occupancy.getFloor() == null ? null : occupancy.getFloor().getId();
        Floor floor = resolveFloor(buildingId, requestedFloorId);
        EvacuationPoint point = resolvePoint(buildingId, request.evacuationPointId());
        if (floor != null && point != null && point.getFloor() != null
                && !point.getFloor().getId().equals(floor.getId())) {
            throw new ConflictException("The evacuation point is not on the selected floor");
        }

        Set<AccessibilityRequirement> requirements = request.requirements() == null
                ? new LinkedHashSet<>()
                : new LinkedHashSet<>(request.requirements());
        if (requirements.isEmpty() && requester.getAccessibilityProfile() != null) {
            requirements = new LinkedHashSet<>(requester.getAccessibilityProfile().getRequirements());
        }

        AssistanceRequest assistanceRequest = new AssistanceRequest();
        assistanceRequest.setIncident(incident);
        assistanceRequest.setRequester(requester);
        assistanceRequest.setFloor(floor);
        assistanceRequest.setEvacuationPoint(point);
        assistanceRequest.setPriority(request.priority());
        assistanceRequest.setLocationNote(trimToNull(request.locationNote()));
        assistanceRequest.setNotes(trimToNull(request.notes()));
        assistanceRequest.setRequirements(requirements);
        assistanceRequest.setStatus(AssistanceStatus.PENDING);
        assistanceRequest.setAutoGenerated(false);
        AssistanceRequest saved = assistanceRequestRepository.save(assistanceRequest);

        addTimelineEntry(
                incident,
                requester,
                UpdateType.ASSISTANCE,
                "Individual assistance request #" + saved.getId() + " created by "
                        + requester.getFirstName() + " " + requester.getLastName() + "."
        );
        incidentRepository.save(incident);
        publishRequestEvent(
                RealtimeEventType.ASSISTANCE_REQUEST_CREATED,
                saved,
                "Individual assistance request #" + saved.getId() + " created by "
                        + requester.getFirstName() + " " + requester.getLastName() + ".",
                null
        );
        return AssistanceRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<AssistanceRequestResponse> listMine(SalamaAccessUserDetails principal) {
        User requester = currentUserService.require(principal);
        return assistanceRequestRepository.findByRequesterIdOrderByCreatedAtDesc(requester.getId()).stream()
                .map(AssistanceRequestResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssistanceRequestResponse> listPending() {
        return assistanceRequestRepository.findByStatusOrderByCreatedAtAsc(AssistanceStatus.PENDING).stream()
                .map(AssistanceRequestResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssistanceRequestResponse> listAll(AssistanceStatus status) {
        List<AssistanceRequest> requests = status == null
                ? assistanceRequestRepository.findAllByOrderByCreatedAtDesc()
                : assistanceRequestRepository.findByStatusOrderByCreatedAtAsc(status);
        return requests.stream().map(AssistanceRequestResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public AssistanceRequestResponse get(SalamaAccessUserDetails principal, Long id) {
        User actor = currentUserService.require(principal);
        AssistanceRequest request = requireRequest(id);
        if (!isPrivileged(actor) && !request.getRequester().getId().equals(actor.getId())) {
            throw new AccessDeniedException("You do not have access to this assistance request");
        }
        return AssistanceRequestResponse.from(request);
    }

    @Transactional
    public AssistanceRequestResponse acknowledge(SalamaAccessUserDetails principal, Long id) {
        User responder = currentUserService.require(principal);
        AssistanceRequest request = requireRequest(id);
        if (request.getStatus() != AssistanceStatus.PENDING) {
            throw new ConflictException("Only a PENDING assistance request can be acknowledged");
        }
        if (isAssignedElsewhere(request, responder)) {
            throw new AccessDeniedException("This assistance request is assigned to another responder");
        }

        request.setStatus(AssistanceStatus.ACKNOWLEDGED);
        request.setAssignedResponder(responder);
        request.setAcknowledgedAt(Instant.now());
        AssistanceRequest saved = assistanceRequestRepository.save(request);
        addStatusTimelineEntry(saved.getIncident(), responder, saved, "ACKNOWLEDGED");
        incidentRepository.save(saved.getIncident());
        publishRequestEvent(
                RealtimeEventType.ASSISTANCE_STATUS_CHANGED,
                saved,
                "Assistance request #" + saved.getId() + " acknowledged by "
                        + responder.getFirstName() + " " + responder.getLastName() + ".",
                saved.getRequester().getId()
        );
        return AssistanceRequestResponse.from(saved);
    }

    @Transactional
    public AssistanceRequestResponse updateStatus(SalamaAccessUserDetails principal,
                                                  Long id,
                                                  AssistanceStatusUpdateRequest request) {
        User responder = currentUserService.require(principal);
        AssistanceRequest assistanceRequest = requireRequest(id);
        if (isAssignedElsewhere(assistanceRequest, responder)) {
            throw new AccessDeniedException("Only the assigned responder or an administrator can update this request");
        }
        if (assistanceRequest.getAssignedResponder() == null) {
            assistanceRequest.setAssignedResponder(responder);
        }

        AssistanceStatus current = assistanceRequest.getStatus();
        AssistanceStatus target = request.status();
        Instant now = Instant.now();

        if (target == current) {
            throw new ConflictException("The assistance request is already " + current);
        }

        switch (target) {
            case ACKNOWLEDGED -> {
                if (current != AssistanceStatus.PENDING) {
                    throw new ConflictException("Only a PENDING assistance request can be acknowledged");
                }
                assistanceRequest.setAcknowledgedAt(now);
            }
            case ASSISTANCE_IN_PROGRESS -> {
                if (current != AssistanceStatus.ACKNOWLEDGED) {
                    throw new ConflictException("Assistance can start only after the request is acknowledged");
                }
                assistanceRequest.setAssistanceStartedAt(now);
            }
            case ASSISTANCE_CONFIRMED -> {
                if (current != AssistanceStatus.ASSISTANCE_IN_PROGRESS) {
                    throw new ConflictException("Assistance can be confirmed only after it is in progress");
                }
                assistanceRequest.setConfirmedAt(now);
                assistanceRequest.setResolvedAt(now);
            }
            case CANCELLED -> {
                if (current == AssistanceStatus.ASSISTANCE_CONFIRMED) {
                    throw new ConflictException("A confirmed assistance request cannot be cancelled");
                }
                assistanceRequest.setCancelledAt(now);
            }
            case PENDING -> throw new ConflictException("An assistance request cannot move back to PENDING");
        }

        assistanceRequest.setStatus(target);
        AssistanceRequest saved = assistanceRequestRepository.save(assistanceRequest);
        addStatusTimelineEntry(saved.getIncident(), responder, saved, target.name());
        incidentRepository.save(saved.getIncident());
        publishRequestEvent(
                RealtimeEventType.ASSISTANCE_STATUS_CHANGED,
                saved,
                "Assistance request #" + saved.getId() + " for "
                        + saved.getRequester().getFirstName() + " " + saved.getRequester().getLastName()
                        + " moved to " + target.name().replace('_', ' ') + ".",
                saved.getRequester().getId()
        );
        return AssistanceRequestResponse.from(saved);
    }

    @Transactional
    public AssistanceRequestResponse addNotes(SalamaAccessUserDetails principal,
                                              Long id,
                                              AssistanceNotesUpdateRequest request) {
        User responder = currentUserService.require(principal);
        if (!isPrivileged(responder)) {
            throw new AccessDeniedException("Only administrators and responders can record assistance notes");
        }
        AssistanceRequest assistanceRequest = requireRequest(id);
        if (isAssignedElsewhere(assistanceRequest, responder)) {
            throw new AccessDeniedException("Only the assigned responder or an administrator can record notes");
        }
        String notes = request.notes().trim();
        assistanceRequest.setNotes(notes);
        AssistanceRequest saved = assistanceRequestRepository.save(assistanceRequest);

        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(responder);
        update.setUpdateType(UpdateType.NOTE);
        update.setMessage("Assistance note for request #" + saved.getId() + " ("
                + saved.getRequester().getFirstName() + " " + saved.getRequester().getLastName() + "): " + notes);
        saved.getIncident().addUpdate(update);
        incidentRepository.save(saved.getIncident());

        publishRequestEvent(
                RealtimeEventType.ASSISTANCE_NOTES_ADDED,
                saved,
                "Responder note recorded on assistance request #" + saved.getId() + ".",
                saved.getRequester().getId()
        );
        return AssistanceRequestResponse.from(saved);
    }

    private boolean isAssignedElsewhere(AssistanceRequest request, User actor) {
        return request.getAssignedResponder() != null
                && !request.getAssignedResponder().getId().equals(actor.getId())
                && actor.getRole() != Role.ADMIN;
    }

    private void addTimelineEntry(EmergencyIncident incident,
                                  User actor,
                                  UpdateType type,
                                  String message) {
        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(actor);
        update.setUpdateType(type);
        update.setMessage(message);
        incident.addUpdate(update);
    }

    private void addStatusTimelineEntry(EmergencyIncident incident,
                                        User actor,
                                        AssistanceRequest request,
                                        String status) {
        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(actor);
        update.setUpdateType(UpdateType.ASSISTANCE);
        update.setMessage("Assistance request #" + request.getId() + " for "
                + request.getRequester().getFirstName() + " " + request.getRequester().getLastName()
                + " changed to " + status.replace('_', ' ') + ".");
        incident.addUpdate(update);
    }

    private void publishRequestEvent(RealtimeEventType type, AssistanceRequest request, String message, Long targetUserId) {
        realtimeEventService.publish(RealtimeEvent.forUser(
                type,
                request.getIncident().getId(),
                request.getIncident().getBuilding().getId(),
                request.getId(),
                request.getStatus().name(),
                request.getFloor() == null ? null : request.getFloor().getLabel(),
                message,
                targetUserId
        ));
    }

    private AssistanceRequest requireRequest(Long id) {
        return assistanceRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assistance request", id));
    }

    private EmergencyIncident requireIncident(Long id) {
        return incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Emergency incident", id));
    }

    private Floor resolveFloor(Long buildingId, Long floorId) {
        if (floorId == null) {
            return null;
        }
        return floorRepository.findByIdAndBuildingId(floorId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor", floorId));
    }

    private EvacuationPoint resolvePoint(Long buildingId, Long pointId) {
        if (pointId == null) {
            return null;
        }
        return evacuationPointRepository.findByIdAndBuildingId(pointId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Evacuation point", pointId));
    }

    private boolean isPrivileged(User user) {
        return user.getRole() == Role.ADMIN || user.getRole() == Role.RESPONDER;
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
