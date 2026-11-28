package com.salamaaccess.backend.service;

import com.salamaaccess.backend.config.GuidanceProperties;
import com.salamaaccess.backend.dto.request.EmergencyActivationRequest;
import com.salamaaccess.backend.dto.request.IncidentUpdateRequest;
import com.salamaaccess.backend.dto.response.AffectedOccupantResponse;
import com.salamaaccess.backend.dto.response.AssistanceRequestResponse;
import com.salamaaccess.backend.dto.response.EmergencyIncidentDetailResponse;
import com.salamaaccess.backend.dto.response.EmergencyIncidentResponse;
import com.salamaaccess.backend.dto.response.EmergencyIncidentSummaryResponse;
import com.salamaaccess.backend.dto.response.IncidentUpdateResponse;
import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.IncidentUpdate;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ActivationSource;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.PriorityLevel;
import com.salamaaccess.backend.enums.UpdateType;
import com.salamaaccess.backend.exception.ConflictException;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.AssistanceRequestRepository;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.EmergencyIncidentRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.IncidentUpdateRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class EmergencyService {

    private final EmergencyIncidentRepository incidentRepository;
    private final BuildingRepository buildingRepository;
    private final FloorRepository floorRepository;
    private final IncidentUpdateRepository incidentUpdateRepository;
    private final BuildingOccupantRepository buildingOccupantRepository;
    private final AssistanceRequestRepository assistanceRequestRepository;
    private final RealtimeEventService realtimeEventService;
    private final CurrentUserService currentUserService;
    private final GuidanceProperties guidanceProperties;
    private final GuidanceOrchestrator guidanceOrchestrator;

    /** Preserved constructor used by existing tests and callers. */
    public EmergencyService(EmergencyIncidentRepository incidentRepository,
                            BuildingRepository buildingRepository,
                            FloorRepository floorRepository,
                            IncidentUpdateRepository incidentUpdateRepository,
                            BuildingOccupantRepository buildingOccupantRepository,
                            AssistanceRequestRepository assistanceRequestRepository,
                            RealtimeEventService realtimeEventService,
                            CurrentUserService currentUserService) {
        this(incidentRepository, buildingRepository, floorRepository, incidentUpdateRepository,
                buildingOccupantRepository, assistanceRequestRepository, realtimeEventService,
                currentUserService, new GuidanceProperties(false, "SIMULATED", false), null);
    }

    @Autowired
    public EmergencyService(EmergencyIncidentRepository incidentRepository,
                            BuildingRepository buildingRepository,
                            FloorRepository floorRepository,
                            IncidentUpdateRepository incidentUpdateRepository,
                            BuildingOccupantRepository buildingOccupantRepository,
                            AssistanceRequestRepository assistanceRequestRepository,
                            RealtimeEventService realtimeEventService,
                            CurrentUserService currentUserService,
                            GuidanceProperties guidanceProperties,
                            GuidanceOrchestrator guidanceOrchestrator) {
        this.incidentRepository = incidentRepository;
        this.buildingRepository = buildingRepository;
        this.floorRepository = floorRepository;
        this.incidentUpdateRepository = incidentUpdateRepository;
        this.buildingOccupantRepository = buildingOccupantRepository;
        this.assistanceRequestRepository = assistanceRequestRepository;
        this.realtimeEventService = realtimeEventService;
        this.currentUserService = currentUserService;
        this.guidanceProperties = guidanceProperties;
        this.guidanceOrchestrator = guidanceOrchestrator;
    }

    @Transactional
    public EmergencyIncidentResponse activate(SalamaAccessUserDetails principal, EmergencyActivationRequest request) {
        return activateWithSource(principal, request, ActivationSource.MANUAL_ADMIN);
    }

    @Transactional
    public EmergencyIncidentResponse activateWithSource(SalamaAccessUserDetails principal,
                                                       EmergencyActivationRequest request,
                                                       ActivationSource source) {
        User actor = currentUserService.require(principal);
        Building building = buildingRepository.findById(request.buildingId())
                .orElseThrow(() -> new ResourceNotFoundException("Building", request.buildingId()));
        Floor floor = resolveFloor(building.getId(), request.floorId());

        List<BuildingOccupant> occupants = affectedOccupants(building.getId(), floor);

        EmergencyIncident incident = new EmergencyIncident();
        incident.setBuilding(building);
        incident.setFloor(floor);
        incident.setReportedBy(actor);
        incident.setTitle(request.title().trim());
        incident.setDescription(trimToNull(request.description()));
        incident.setIncidentType(request.incidentType());
        incident.setSeverity(request.severity());
        incident.setStatus(IncidentStatus.ACTIVE);
        incident.setActivationSource(source == null ? ActivationSource.MANUAL_ADMIN : source);
        incident.setStartedAt(Instant.now());
        addTimelineEntry(
                incident,
                actor,
                UpdateType.STATUS_CHANGE,
                "Emergency activated: " + incident.getTitle()
                        + ". General emergency notification issued for " + building.getName()
                        + (floor == null ? " (whole building)" : " · " + floor.getLabel()) + "."
        );
        incident = incidentRepository.save(incident);

        int generated = generateAssistanceRequests(incident, occupants, actor);
        if (generated == 0) {
            addTimelineEntry(
                    incident,
                    actor,
                    UpdateType.OPERATIONAL,
                    "No registered occupant on the affected floor has accessibility requirements requiring an individual assistance request."
            );
        } else {
            addTimelineEntry(
                    incident,
                    actor,
                    UpdateType.ASSISTANCE,
                    "Auto-identification generated " + generated + " individual assistance request"
                            + (generated == 1 ? "" : "s") + " from registered occupancy and accessibility requirements."
            );
        }
        incident = incidentRepository.save(incident);

        String floorLabel = floor == null ? "whole building" : floor.getLabel();
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.INCIDENT_ACTIVATED,
                incident.getId(),
                building.getId(),
                null,
                null,
                floorLabel,
                incident.getIncidentType() + " emergency activated at " + building.getName()
                        + " · " + floorLabel + ". " + generated + " individual assistance request"
                        + (generated == 1 ? "" : "s") + " generated for " + occupants.size() + " registered occupant"
                        + (occupants.size() == 1 ? "" : "s") + "."
        ));

        if (guidanceProperties.enabled() && guidanceOrchestrator != null) {
            guidanceOrchestrator.onIncidentActivated(incident, actor);
        }
        return EmergencyIncidentResponse.from(incident);
    }

    @Transactional(readOnly = true)
    public EmergencyIncident getIncidentEntity(Long id) {
        return requireIncident(id);
    }

    @Transactional(readOnly = true)
    public List<EmergencyIncident> activeIncidentsForBuilding(Long buildingId) {
        return incidentRepository.findByBuildingIdAndStatus(buildingId, IncidentStatus.ACTIVE);
    }

    @Transactional(readOnly = true)
    public List<EmergencyIncidentResponse> listActive() {
        return incidentRepository.findByStatusOrderByStartedAtDesc(IncidentStatus.ACTIVE).stream()
                .map(EmergencyIncidentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EmergencyIncidentResponse> listHistory(IncidentStatus status) {
        List<EmergencyIncident> incidents = status == null
                ? incidentRepository.findAllByOrderByStartedAtDesc()
                : incidentRepository.findByStatusOrderByStartedAtDesc(status);
        return incidents.stream().map(EmergencyIncidentResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public EmergencyIncidentDetailResponse getDetail(Long id) {
        return EmergencyIncidentDetailResponse.from(requireIncident(id));
    }

    @Transactional(readOnly = true)
    public List<IncidentUpdateResponse> getUpdates(Long id) {
        requireIncident(id);
        return incidentUpdateRepository.findByIncidentIdOrderByCreatedAtAsc(id).stream()
                .map(IncidentUpdateResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public EmergencyIncidentSummaryResponse getSummary(Long id) {
        EmergencyIncident incident = requireIncident(id);
        List<BuildingOccupant> occupants = affectedOccupants(
                incident.getBuilding().getId(),
                incident.getFloor()
        );
        List<AssistanceRequest> requests = assistanceRequestRepository
                .findByIncidentIdOrderByCreatedAtDesc(incident.getId());

        Map<Long, AssistanceRequest> requestsByUser = new LinkedHashMap<>();
        for (AssistanceRequest request : requests) {
            requestsByUser.putIfAbsent(request.getRequester().getId(), request);
        }

        List<AffectedOccupantResponse> occupantResponses = occupants.stream()
                .map(occupant -> AffectedOccupantResponse.from(
                        occupant,
                        requestsByUser.get(occupant.getUser().getId())
                ))
                .toList();
        List<AssistanceRequestResponse> requestResponses = requests.stream()
                .map(AssistanceRequestResponse::from)
                .toList();

        return EmergencyIncidentSummaryResponse.from(incident, occupantResponses, requestResponses);
    }

    @Transactional
    public EmergencyIncidentResponse resolve(SalamaAccessUserDetails principal, Long id) {
        User actor = currentUserService.require(principal);
        EmergencyIncident incident = requireActiveIncident(id, "resolve");
        incident.setStatus(IncidentStatus.RESOLVED);
        incident.setResolvedAt(Instant.now());
        addTimelineEntry(incident, actor, UpdateType.STATUS_CHANGE, "Emergency resolved");
        incident = incidentRepository.save(incident);
        if (guidanceProperties.enabled() && guidanceOrchestrator != null) {
            guidanceOrchestrator.closeSessions(incident, IncidentStatus.RESOLVED);
        }
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.INCIDENT_RESOLVED,
                incident.getId(),
                incident.getBuilding().getId(),
                null,
                "RESOLVED",
                floorLabel(incident),
                incident.getTitle() + " has been resolved. Assistance records are retained for audit."
        ));
        return EmergencyIncidentResponse.from(incident);
    }

    @Transactional
    public EmergencyIncidentResponse cancel(SalamaAccessUserDetails principal, Long id) {
        User actor = currentUserService.require(principal);
        EmergencyIncident incident = requireActiveIncident(id, "cancel");
        incident.setStatus(IncidentStatus.CANCELLED);
        incident.setCancelledAt(Instant.now());
        addTimelineEntry(incident, actor, UpdateType.STATUS_CHANGE, "Emergency cancelled");
        incident = incidentRepository.save(incident);
        if (guidanceProperties.enabled() && guidanceOrchestrator != null) {
            guidanceOrchestrator.closeSessions(incident, IncidentStatus.CANCELLED);
        }
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.INCIDENT_CANCELLED,
                incident.getId(),
                incident.getBuilding().getId(),
                null,
                "CANCELLED",
                floorLabel(incident),
                incident.getTitle() + " has been cancelled."
        ));
        return EmergencyIncidentResponse.from(incident);
    }

    @Transactional
    public IncidentUpdateResponse addUpdate(SalamaAccessUserDetails principal, Long id, IncidentUpdateRequest request) {
        User actor = currentUserService.require(principal);
        EmergencyIncident incident = requireIncident(id);
        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(actor);
        update.setUpdateType(request.updateType());
        update.setMessage(request.message().trim());
        incident.addUpdate(update);
        IncidentUpdate saved = incidentUpdateRepository.save(update);
        incidentRepository.save(incident);
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.INCIDENT_UPDATED,
                incident.getId(),
                incident.getBuilding().getId(),
                null,
                null,
                floorLabel(incident),
                request.updateType() + ": " + request.message().trim()
        ));
        return IncidentUpdateResponse.from(saved);
    }

    private int generateAssistanceRequests(EmergencyIncident incident,
                                           List<BuildingOccupant> occupants,
                                           User actor) {
        int generated = 0;
        for (BuildingOccupant occupant : occupants) {
            AccessibilityProfile profile = occupant.getUser().getAccessibilityProfile();
            Set<AccessibilityRequirement> requirements = profile == null
                    ? Set.of()
                    : new LinkedHashSet<>(profile.getRequirements());
            boolean designatedAssistant = profile != null && profile.isRequiresDesignatedAssistant();
            if (requirements.isEmpty() && !designatedAssistant) {
                continue;
            }
            if (assistanceRequestRepository.existsByIncidentIdAndRequesterId(
                    incident.getId(), occupant.getUser().getId())) {
                continue;
            }
            if (designatedAssistant && !requirements.contains(AccessibilityRequirement.DESIGNATED_ASSISTANCE)) {
                requirements.add(AccessibilityRequirement.DESIGNATED_ASSISTANCE);
            }

            AssistanceRequest assistanceRequest = new AssistanceRequest();
            assistanceRequest.setIncident(incident);
            assistanceRequest.setRequester(occupant.getUser());
            assistanceRequest.setFloor(occupant.getFloor() != null ? occupant.getFloor() : incident.getFloor());
            assistanceRequest.setPriority(derivePriority(requirements));
            assistanceRequest.setRequirements(requirements);
            assistanceRequest.setAutoGenerated(true);
            assistanceRequest.setLocationNote(trimToNull(occupant.getUnitLabel()));
            assistanceRequest.setNotes("Automatically identified from registered occupancy and accessibility profile. "
                    + "Confirm the person's location and needs before acting.");
            assistanceRequest.setStatus(AssistanceStatus.PENDING);
            AssistanceRequest saved = assistanceRequestRepository.save(assistanceRequest);
            generated++;

            String person = occupant.getUser().getFirstName() + " " + occupant.getUser().getLastName();
            addTimelineEntry(
                    incident,
                    actor,
                    UpdateType.ASSISTANCE,
                    "Individual assistance request #" + saved.getId() + " generated for " + person
                            + ". Requirements: " + formatRequirements(requirements) + "."
            );
            realtimeEventService.publish(RealtimeEvent.of(
                    RealtimeEventType.ASSISTANCE_REQUEST_CREATED,
                    incident.getId(),
                    incident.getBuilding().getId(),
                    saved.getId(),
                    saved.getStatus().name(),
                    floorLabel(incident),
                    "Individual assistance request #" + saved.getId() + " generated for " + person + "."
            ));
        }
        return generated;
    }

    private PriorityLevel derivePriority(Set<AccessibilityRequirement> requirements) {
        if (requirements.contains(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)
                || requirements.contains(AccessibilityRequirement.MOBILITY_ASSISTANCE)
                || requirements.contains(AccessibilityRequirement.DESIGNATED_ASSISTANCE)) {
            return PriorityLevel.IMMEDIATE;
        }
        if (requirements.contains(AccessibilityRequirement.VISUAL_ALERTS)
                || requirements.contains(AccessibilityRequirement.AUDIO_INSTRUCTIONS)
                || requirements.contains(AccessibilityRequirement.VIBRATION_ALERTS)) {
            return PriorityLevel.URGENT;
        }
        return PriorityLevel.ROUTINE;
    }

    private String formatRequirements(Set<AccessibilityRequirement> requirements) {
        if (requirements.isEmpty()) {
            return "none recorded";
        }
        return requirements.stream()
                .map(requirement -> requirement.name().replace('_', ' ').toLowerCase())
                .sorted()
                .reduce((a, b) -> a + ", " + b)
                .orElse("none recorded");
    }

    private List<BuildingOccupant> affectedOccupants(Long buildingId, Floor floor) {
        if (floor == null) {
            return buildingOccupantRepository.findByBuildingIdOrderByCreatedAtAsc(buildingId);
        }
        return new ArrayList<>(buildingOccupantRepository
                .findByBuildingIdAndFloorIdOrderByCreatedAtAsc(buildingId, floor.getId()));
    }

    private EmergencyIncident requireIncident(Long id) {
        return incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Emergency incident", id));
    }

    private EmergencyIncident requireActiveIncident(Long id, String action) {
        EmergencyIncident incident = requireIncident(id);
        if (incident.getStatus() != IncidentStatus.ACTIVE) {
            throw new ConflictException("Only an ACTIVE emergency can be " + action + "ed");
        }
        return incident;
    }

    private Floor resolveFloor(Long buildingId, Long floorId) {
        if (floorId == null) {
            return null;
        }
        return floorRepository.findByIdAndBuildingId(floorId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor", floorId));
    }

    private String floorLabel(EmergencyIncident incident) {
        return incident.getFloor() == null ? "whole building" : incident.getFloor().getLabel();
    }

    private void addTimelineEntry(EmergencyIncident incident, User author, UpdateType type, String message) {
        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(author);
        update.setUpdateType(type);
        update.setMessage(message);
        incident.addUpdate(update);
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
