package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.SensorEventRequest;
import com.salamaaccess.backend.dto.request.SimulatedFireRequest;
import com.salamaaccess.backend.dto.response.GuidanceSessionResponse;
import com.salamaaccess.backend.dto.response.SensorEventResponse;
import com.salamaaccess.backend.dto.response.SimulatedActivationResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.SensorEvent;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.ActivationSource;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.SensorEventStatus;
import com.salamaaccess.backend.enums.SensorSource;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.repository.SensorEventRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.sensor.SensorEventAdapter;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Validates inbound events, suppresses duplicates, and correlates accepted events to incidents. */
@Service
public class SensorEventService {

    private final SensorEventRepository repository;
    private final BuildingRepository buildingRepository;
    private final FloorRepository floorRepository;
    private final NavigationNodeRepository nodeRepository;
    private final BuildingAccessService accessService;
    private final CurrentUserService currentUserService;
    private final List<SensorEventAdapter> adapters;
    private final EmergencyService emergencyService;
    private final GuidanceOrchestrator guidanceOrchestrator;
    private final RealtimeEventService realtimeEventService;

    public SensorEventService(SensorEventRepository repository,
                              BuildingRepository buildingRepository,
                              FloorRepository floorRepository,
                              NavigationNodeRepository nodeRepository,
                              BuildingAccessService accessService,
                              CurrentUserService currentUserService,
                              List<SensorEventAdapter> adapters,
                              EmergencyService emergencyService,
                              GuidanceOrchestrator guidanceOrchestrator,
                              RealtimeEventService realtimeEventService) {
        this.repository = repository;
        this.buildingRepository = buildingRepository;
        this.floorRepository = floorRepository;
        this.nodeRepository = nodeRepository;
        this.accessService = accessService;
        this.currentUserService = currentUserService;
        this.adapters = adapters;
        this.emergencyService = emergencyService;
        this.guidanceOrchestrator = guidanceOrchestrator;
        this.realtimeEventService = realtimeEventService;
    }

    @Transactional
    public SensorEventResponse receive(SalamaAccessUserDetails principal, SensorEventRequest request) {
        User actor = currentUserService.require(principal);
        accessService.requireAdminBuilding(principal, request.buildingId());
        SensorEventAdapter adapter = adapters.stream()
                .filter(candidate -> candidate.supports(request.source()))
                .findFirst()
                .orElse(null);
        SensorEventAdapter.Validation validation = adapter == null
                ? SensorEventAdapter.Validation.invalid("No configured adapter accepts this source")
                : adapter.validate(request);

        SensorEvent event = new SensorEvent();
        event.setBuilding(buildingRepository.findById(request.buildingId())
                .orElseThrow(() -> new ResourceNotFoundException("Building", request.buildingId())));
        event.setFloor(request.floorId() == null ? null : floorRepository.findById(request.floorId())
                .orElseThrow(() -> new ResourceNotFoundException("Floor", request.floorId())));
        event.setNode(request.nodeId() == null ? null : nodeRepository.findById(request.nodeId())
                .orElseThrow(() -> new ResourceNotFoundException("Navigation node", request.nodeId())));
        event.setReceivedBy(actor);
        event.setSource(request.source());
        event.setEventType(request.eventType() == null ? "" : request.eventType().trim());
        event.setSeverity(request.severity());
        event.setPayloadJson(request.payloadJson());
        event.setEventTime(request.eventTime() == null ? Instant.now() : request.eventTime());
        event.setReceivedAt(Instant.now());
        event.setSimulated(validation.valid() && validation.simulated());
        event.setValidationNotes(validation.notes());

        if (!validation.valid()) {
            event.setStatus(SensorEventStatus.REJECTED);
        } else if (duplicate(request)) {
            event.setStatus(SensorEventStatus.DISCARDED);
            event.setValidationNotes("Duplicate or stale event; discarded without activation.");
        } else {
            event.setStatus(SensorEventStatus.VALIDATED);
        }
        SensorEvent saved = repository.save(event);

        if (saved.getStatus() == SensorEventStatus.VALIDATED && request.createIncident()) {
            correlateOrActivate(principal, saved, request);
            saved = repository.save(saved);
        }
        if (saved.getStatus() == SensorEventStatus.VALIDATED) {
            realtimeEventService.publish(RealtimeEvent.of(
                    RealtimeEventType.SENSOR_EVENT_VALIDATED,
                    saved.getIncident() == null ? null : saved.getIncident().getId(),
                    saved.getBuilding().getId(),
                    saved.getId(),
                    saved.getStatus().name(),
                    saved.getFloor() == null ? null : saved.getFloor().getLabel(),
                    saved.getSource() + " event validated. " + saved.getValidationNotes()));
        }
        return SensorEventResponse.from(saved);
    }

    @Transactional
    public SimulatedActivationResponse simulatedFire(SalamaAccessUserDetails principal, SimulatedFireRequest request) {
        Building building = accessService.requireAdminBuilding(principal, request.buildingId());
        Floor floor = request.floorId() == null ? null : floorRepository.findByIdAndBuildingId(
                        request.floorId(), building.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Floor", request.floorId()));
        SensorEventRequest sensorRequest = new SensorEventRequest(
                SensorSource.SIMULATED_FIRE_ALARM,
                "FIRE_ALARM",
                building.getId(),
                floor == null ? null : floor.getId(),
                null,
                request.severity() == null ? SeverityLevel.HIGH : request.severity(),
                Instant.now(),
                "{\"simulation\":true,\"source\":\"SIMULATED_FIRE_ALARM\"}",
                true,
                request.title(),
                request.description());
        SensorEventResponse sensorEvent = receive(principal, sensorRequest);
        EmergencyIncident incident = sensorEvent.incidentId() == null ? null
                : emergencyService.getIncidentEntity(sensorEvent.incidentId());
        List<GuidanceSessionResponse> sessions = incident == null
                ? List.of() : guidanceOrchestrator.sessionsForIncident(incident.getId());
        String responseLabel = "SIMULATED - fire alarm activation for demonstration, not real detection.";
        return new SimulatedActivationResponse(
                incident == null ? null : com.salamaaccess.backend.dto.response.EmergencyIncidentResponse.from(incident),
                ActivationSource.SIMULATED_FIRE_ALARM,
                responseLabel,
                sensorEvent,
                sessions);
    }

    @Transactional(readOnly = true)
    public List<SensorEventResponse> forIncident(Long incidentId) {
        return repository.findByIncidentIdOrderByReceivedAtDesc(incidentId).stream()
                .map(SensorEventResponse::from)
                .toList();
    }

    private void correlateOrActivate(SalamaAccessUserDetails principal, SensorEvent event, SensorEventRequest request) {
        List<EmergencyIncident> active = emergencyService.activeIncidentsForBuilding(event.getBuilding().getId());
        if (!active.isEmpty()) {
            event.setIncident(active.get(0));
            return;
        }
        com.salamaaccess.backend.dto.request.EmergencyActivationRequest activation =
                new com.salamaaccess.backend.dto.request.EmergencyActivationRequest(
                        event.getBuilding().getId(),
                        event.getFloor() == null ? null : event.getFloor().getId(),
                        request.title() == null || request.title().isBlank()
                                ? "Simulated " + event.getEventType() + " activation"
                                : request.title().trim(),
                        request.description(),
                        IncidentType.FIRE,
                        request.severity() == null ? SeverityLevel.HIGH : request.severity());
        ActivationSource source = event.getSource() == SensorSource.SIMULATED_FIRE_ALARM
                ? ActivationSource.SIMULATED_FIRE_ALARM
                : event.getSource() == SensorSource.SECURITY_REPORT
                        ? ActivationSource.SECURITY_REPORT
                        : event.getSource() == SensorSource.USER_REPORT
                                ? ActivationSource.USER_REPORT : ActivationSource.SIMULATED_FIRE_ALARM;
        var activationResponse = emergencyService.activateWithSource(principal, activation, source);
        event.setIncident(emergencyService.getIncidentEntity(activationResponse.id()));
    }

    private boolean duplicate(SensorEventRequest request) {
        Instant time = request.eventTime() == null ? Instant.now() : request.eventTime();
        return !repository.findBySourceAndEventTypeAndPayloadJsonAndEventTimeBetween(
                request.source(),
                request.eventType(),
                request.payloadJson(),
                time.minus(5, ChronoUnit.MINUTES),
                time.plus(5, ChronoUnit.MINUTES)).isEmpty();
    }
}
