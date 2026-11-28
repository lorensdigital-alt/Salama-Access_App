package com.salamaaccess.backend.service;

import com.salamaaccess.backend.config.GuidanceProperties;
import com.salamaaccess.backend.dto.request.HazardRequest;
import com.salamaaccess.backend.dto.response.HazardEventResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.EmergencyIncidentRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/** Simulated hazard injection and clearing. Clearing never silently re-routes users. */
@Service
public class HazardEventService {

    private final HazardEventRepository repository;
    private final FloorRepository floorRepository;
    private final NavigationNodeRepository nodeRepository;
    private final NavigationEdgeRepository edgeRepository;
    private final EmergencyIncidentRepository incidentRepository;
    private final BuildingAccessService accessService;
    private final CurrentUserService currentUserService;
    private final GuidanceOrchestrator orchestrator;
    private final GuidanceProperties guidanceProperties;
    private final RealtimeEventService realtimeEventService;

    public HazardEventService(HazardEventRepository repository,
                              FloorRepository floorRepository,
                              NavigationNodeRepository nodeRepository,
                              NavigationEdgeRepository edgeRepository,
                              EmergencyIncidentRepository incidentRepository,
                              BuildingAccessService accessService,
                              CurrentUserService currentUserService,
                              GuidanceOrchestrator orchestrator,
                              GuidanceProperties guidanceProperties,
                              RealtimeEventService realtimeEventService) {
        this.repository = repository;
        this.floorRepository = floorRepository;
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
        this.incidentRepository = incidentRepository;
        this.accessService = accessService;
        this.currentUserService = currentUserService;
        this.orchestrator = orchestrator;
        this.guidanceProperties = guidanceProperties;
        this.realtimeEventService = realtimeEventService;
    }

    @Transactional
    public HazardEventResponse create(SalamaAccessUserDetails principal, HazardRequest request) {
        User actor = currentUserService.require(principal);
        Floor floor = floorRepository.findById(request.floorId())
                .orElseThrow(() -> new ResourceNotFoundException("Floor", request.floorId()));
        Building building = floor.getBuilding();
        accessService.requireAdmin(actor, building);

        EmergencyIncident incident = null;
        if (request.incidentId() != null) {
            incident = incidentRepository.findById(request.incidentId())
                    .filter(value -> value.getBuilding().getId().equals(building.getId()))
                    .orElseThrow(() -> new ResourceNotFoundException("Emergency incident", request.incidentId()));
        }
        if (request.nodeId() == null && request.edgeId() == null) {
            throw new IllegalStateException("A hazard must target a node or an edge");
        }
        HazardEvent hazard = new HazardEvent();
        hazard.setIncident(incident);
        hazard.setFloor(floor);
        hazard.setNode(request.nodeId() == null ? null : node(request.nodeId(), floor.getId()));
        hazard.setEdge(request.edgeId() == null ? null : edge(request.edgeId(), floor.getId()));
        hazard.setHazardType(request.hazardType());
        hazard.setStatus(HazardStatus.KNOWN_HAZARD);
        hazard.setSimulated(true);
        hazard.setReportedBy(actor);
        hazard.setDescription(request.description() == null
                ? "SIMULATED " + request.hazardType() + " hazard injection"
                : request.description().trim());
        hazard.setReportedAt(Instant.now());
        HazardEvent saved = repository.save(hazard);
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.HAZARD_ACTIVATED,
                incident == null ? null : incident.getId(),
                building.getId(),
                saved.getId(),
                saved.getStatus().name(),
                floor.getLabel(),
                "SIMULATED " + saved.getHazardType() + " hazard activated on "
                        + (saved.getEdge() != null ? "edge #" + saved.getEdge().getId()
                                : "node #" + (saved.getNode() == null ? "?" : saved.getNode().getId())) + "."));
        if (guidanceProperties.enabled() && incident != null) {
            orchestrator.recalculateForIncident(incident.getId(), "HAZARD_ACTIVATED");
        }
        return HazardEventResponse.from(saved);
    }

    @Transactional
    public HazardEventResponse clear(SalamaAccessUserDetails principal, Long hazardId) {
        User actor = currentUserService.require(principal);
        HazardEvent hazard = repository.findById(hazardId)
                .orElseThrow(() -> new ResourceNotFoundException("Hazard event", hazardId));
        accessService.requireAdmin(actor, hazard.getFloor().getBuilding());
        hazard.setStatus(HazardStatus.CLEAR);
        hazard.setClearedAt(Instant.now());
        HazardEvent saved = repository.save(hazard);
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.HAZARD_CLEARED,
                hazard.getIncident() == null ? null : hazard.getIncident().getId(),
                hazard.getFloor().getBuilding().getId(),
                saved.getId(),
                saved.getStatus().name(),
                hazard.getFloor().getLabel(),
                "SIMULATED hazard cleared. Existing routes are not changed automatically."));
        return HazardEventResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<HazardEventResponse> list() {
        return repository.findAllByOrderByReportedAtDesc().stream()
                .map(HazardEventResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HazardEventResponse> forIncident(Long incidentId) {
        return repository.findByIncidentIdAndStatusOrderByReportedAtDesc(incidentId, HazardStatus.KNOWN_HAZARD)
                .stream().map(HazardEventResponse::from).toList();
    }

    private NavigationNode node(Long nodeId, Long floorId) {
        return nodeRepository.findById(nodeId)
                .filter(node -> node.getFloorPlan().getFloor().getId().equals(floorId))
                .orElseThrow(() -> new ResourceNotFoundException("Navigation node", nodeId));
    }

    private NavigationEdge edge(Long edgeId, Long floorId) {
        return edgeRepository.findById(edgeId)
                .filter(edge -> edge.getFloorPlan().getFloor().getId().equals(floorId))
                .orElseThrow(() -> new ResourceNotFoundException("Navigation edge", edgeId));
    }
}
