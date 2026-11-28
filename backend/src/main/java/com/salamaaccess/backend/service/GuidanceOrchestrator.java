package com.salamaaccess.backend.service;

import com.salamaaccess.backend.config.GuidanceProperties;
import com.salamaaccess.backend.dto.request.GuidanceSosRequest;
import com.salamaaccess.backend.dto.response.GuidanceAuditResponse;
import com.salamaaccess.backend.dto.response.GuidanceRouteResponse;
import com.salamaaccess.backend.dto.response.GuidanceSessionResponse;
import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.GuidanceRoute;
import com.salamaaccess.backend.entity.GuidanceSession;
import com.salamaaccess.backend.entity.GuidanceStep;
import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.OccupantLocation;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.GuidanceSessionStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.GuidanceDecisionAuditRepository;
import com.salamaaccess.backend.repository.GuidanceRouteRepository;
import com.salamaaccess.backend.repository.GuidanceSessionRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.OccupantLocationRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.evacuation.EvacuationDecisionEngine;
import com.salamaaccess.backend.service.navigation.EvacuationRoutingService;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.service.navigation.NavigationGraphService;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Coordinates deterministic decisions, route versions, audits, assistance, and notifications. */
@Service
public class GuidanceOrchestrator {

    private static final Set<NavigationNodeType> ALL_DESTINATIONS = Set.of(
            NavigationNodeType.ACCESSIBLE_EXIT, NavigationNodeType.EMERGENCY_EXIT,
            NavigationNodeType.REFUGE_AREA, NavigationNodeType.ASSEMBLY_POINT);
    private static final Set<GuidanceSessionStatus> RESPONDER_QUEUE_STATUSES = Set.of(
            GuidanceSessionStatus.ACTIVE, GuidanceSessionStatus.ROUTE_UPDATED,
            GuidanceSessionStatus.ASSISTANCE_REQUESTED, GuidanceSessionStatus.REFUGE_ASSIGNED,
            GuidanceSessionStatus.ESCALATED);
    private static final double MAX_LOCATION_SNAP_DISTANCE = 0.35;

    private final GuidanceProperties properties;
    private final GuidanceSessionRepository sessionRepository;
    private final GuidanceRouteRepository routeRepository;
    private final GuidanceDecisionAuditRepository auditRepository;
    private final FloorPlanRepository planRepository;
    private final BuildingOccupantRepository occupantRepository;
    private final OccupantLocationRepository locationRepository;
    private final HazardEventRepository hazardRepository;
    private final EvacuationProcedureService procedureService;
    private final NavigationGraphService graphService;
    private final EvacuationRoutingService routingService;
    private final EvacuationDecisionEngine decisionEngine;
    private final GuidanceAuditService auditService;
    private final GuidanceAssistanceService assistanceService;
    private final CurrentUserService currentUserService;
    private final RealtimeEventService realtimeEventService;

    public GuidanceOrchestrator(GuidanceProperties properties,
                                GuidanceSessionRepository sessionRepository,
                                GuidanceRouteRepository routeRepository,
                                GuidanceDecisionAuditRepository auditRepository,
                                FloorPlanRepository planRepository,
                                BuildingOccupantRepository occupantRepository,
                                OccupantLocationRepository locationRepository,
                                HazardEventRepository hazardRepository,
                                EvacuationProcedureService procedureService,
                                NavigationGraphService graphService,
                                EvacuationRoutingService routingService,
                                EvacuationDecisionEngine decisionEngine,
                                GuidanceAuditService auditService,
                                GuidanceAssistanceService assistanceService,
                                CurrentUserService currentUserService,
                                RealtimeEventService realtimeEventService) {
        this.properties = properties;
        this.sessionRepository = sessionRepository;
        this.routeRepository = routeRepository;
        this.auditRepository = auditRepository;
        this.planRepository = planRepository;
        this.occupantRepository = occupantRepository;
        this.locationRepository = locationRepository;
        this.hazardRepository = hazardRepository;
        this.procedureService = procedureService;
        this.graphService = graphService;
        this.routingService = routingService;
        this.decisionEngine = decisionEngine;
        this.auditService = auditService;
        this.assistanceService = assistanceService;
        this.currentUserService = currentUserService;
        this.realtimeEventService = realtimeEventService;
    }

    @Transactional
    public void onIncidentActivated(EmergencyIncident incident, User actor) {
        if (!properties.enabled()) {
            return;
        }
        Floor floor = incident.getFloor();
        List<BuildingOccupant> occupants = floor == null
                ? occupantRepository.findByBuildingIdOrderByCreatedAtAsc(incident.getBuilding().getId())
                : occupantRepository.findByBuildingIdAndFloorIdOrderByCreatedAtAsc(
                        incident.getBuilding().getId(), floor.getId());
        for (BuildingOccupant occupant : occupants) {
            createSession(incident, occupant.getUser(), actor);
        }
    }

    @Transactional(readOnly = true)
    public List<GuidanceSessionResponse> sessionsForIncident(Long incidentId) {
        return sessionRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId).stream()
                .map(GuidanceSessionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<GuidanceSessionResponse> sessionsForIncident(SalamaAccessUserDetails principal, Long incidentId) {
        User actor = currentUserService.require(principal);
        if (isPrivileged(actor)
                || sessionRepository.findByIncidentIdAndUserId(incidentId, actor.getId()).isPresent()) {
            return sessionsForIncident(incidentId);
        }
        throw new AccessDeniedException("You do not have access to this guidance session");
    }

    @Transactional(readOnly = true)
    public GuidanceSessionResponse get(SalamaAccessUserDetails principal, Long sessionId) {
        GuidanceSession session = require(sessionId);
        User actor = currentUserService.require(principal);
        if (!isPrivileged(actor) && !session.getUser().getId().equals(actor.getId())) {
            throw new AccessDeniedException("You do not have access to this guidance session");
        }
        return GuidanceSessionResponse.from(session);
    }

    @Transactional(readOnly = true)
    public List<GuidanceSessionResponse> responderQueue() {
        return sessionRepository.findByStatusInOrderByCreatedAtAsc(RESPONDER_QUEUE_STATUSES).stream()
                .map(GuidanceSessionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<GuidanceAuditResponse> audit(SalamaAccessUserDetails principal, Long sessionId) {
        GuidanceSession session = require(sessionId);
        User actor = currentUserService.require(principal);
        if (!isPrivileged(actor) && !session.getUser().getId().equals(actor.getId())) {
            throw new AccessDeniedException("You do not have access to this guidance session");
        }
        return auditRepository.findBySessionIdOrderByDecidedAtAsc(sessionId).stream()
                .map(GuidanceAuditResponse::from)
                .toList();
    }

    @Transactional
    public GuidanceSessionResponse recalculate(SalamaAccessUserDetails principal, Long sessionId, String reason) {
        GuidanceSession session = require(sessionId);
        User actor = currentUserService.require(principal);
        if (!isPrivileged(actor)) {
            throw new AccessDeniedException("Only administrators and responders can recalculate guidance");
        }
        return GuidanceSessionResponse.from(recalculateInternal(session, actor,
                "RECALCULATION" + (reason == null || reason.isBlank() ? "" : ": " + reason.trim())));
    }

    @Transactional
    public void recalculateForIncident(Long incidentId, String triggeredBy) {
        if (!properties.enabled()) {
            return;
        }
        for (GuidanceSession session : sessionRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)) {
            recalculateInternal(session, null, triggeredBy);
        }
    }

    @Transactional
    public GuidanceSessionResponse sos(SalamaAccessUserDetails principal, Long sessionId, GuidanceSosRequest request) {
        GuidanceSession session = require(sessionId);
        User actor = currentUserService.require(principal);
        if (!isPrivileged(actor) && !session.getUser().getId().equals(actor.getId())) {
            throw new AccessDeniedException("You do not have access to this guidance session");
        }
        AssistanceRequest assistanceRequest = assistanceService.ensureForSos(session, request);
        session.setAssistanceRequestId(assistanceRequest.getId());
        session.setStatus(GuidanceSessionStatus.ESCALATED);
        session.setLastCalculatedAt(Instant.now());
        GuidanceSession saved = sessionRepository.save(session);
        auditService.record(saved, saved.getIncident(), actor,
                new EvacuationDecisionEngine.Decision(GuidanceOutcome.HUMAN_RESPONSE_REQUIRED,
                        "R90_DEFAULT_UNCERTAIN", "Manual SOS escalation", List.of(), false),
                snapshotFor(saved), null, "SOS");
        publish(saved, RealtimeEventType.GUIDANCE_ESCALATED,
                "Manual SOS escalated guidance session #" + saved.getId() + ".");
        return GuidanceSessionResponse.from(saved);
    }

    @Transactional
    public void closeSessions(EmergencyIncident incident, IncidentStatus status) {
        for (GuidanceSession session : sessionRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId())) {
            if (status == IncidentStatus.RESOLVED) {
                session.setStatus(GuidanceSessionStatus.COMPLETED);
                session.setCompletedAt(Instant.now());
            } else if (status == IncidentStatus.CANCELLED) {
                session.setStatus(GuidanceSessionStatus.CANCELLED);
                session.setCancelledAt(Instant.now());
            } else {
                continue;
            }
            sessionRepository.save(session);
        }
    }

    private void createSession(EmergencyIncident incident, User user, User actor) {
        if (sessionRepository.existsByIncidentIdAndUserId(incident.getId(), user.getId())) {
            return;
        }
        Evaluation evaluation = evaluate(incident, user);
        GuidanceSession session = new GuidanceSession();
        session.setIncident(incident);
        session.setUser(user);
        session.setFloor(evaluation.floor());
        session.setFloorPlan(evaluation.plan());
        session.setStartNode(evaluation.startNode());
        session.setLocationProvenance(evaluation.provenance());
        session.setOutcome(evaluation.decision().outcome());
        session.setStatus(statusFor(evaluation.decision().outcome()));
        session.setDecisionReason(evaluation.decision().reason());
        session.setRuleId(evaluation.decision().ruleId());
        session.setWarnings(join(evaluation.decision().warnings()));
        session.setPlanSha256(evaluation.planHash());
        session.setProcedureSha256(evaluation.procedureHash());
        session.setLastCalculatedAt(Instant.now());
        GuidanceSession saved = sessionRepository.save(session);

        String routeHash = applyRoute(saved, evaluation, evaluation.decision(), actor, "ACTIVATION");
        saved = sessionRepository.save(saved);
        auditService.record(saved, incident, user, evaluation.decision(), evaluation.input(), routeHash, "ACTIVATION");
        maybeCreateAssistance(saved, evaluation, actor);
        publish(saved, RealtimeEventType.GUIDANCE_SESSION_CREATED,
                "Guidance session #" + saved.getId() + " created: " + saved.getOutcome()
                        + " (" + saved.getRuleId() + ").");
        if (saved.getStatus() == GuidanceSessionStatus.ESCALATED) {
            publish(saved, RealtimeEventType.GUIDANCE_ESCALATED,
                    "Guidance session #" + saved.getId() + " escalated: " + saved.getDecisionReason() + ".");
        }
    }

    private GuidanceSession recalculateInternal(GuidanceSession session, User actor, String triggeredBy) {
        if (session.getIncident().getStatus() != IncidentStatus.ACTIVE) {
            return session;
        }
        Evaluation evaluation = evaluate(session.getIncident(), session.getUser());
        EvacuationDecisionEngine.Decision decision = evaluation.decision();
        String routeHash = applyRoute(session, evaluation, decision, actor, triggeredBy);
        session.setOutcome(decision.outcome());
        session.setDecisionReason(decision.reason());
        session.setRuleId(decision.ruleId());
        session.setWarnings(join(decision.warnings()));
        session.setPlanSha256(evaluation.planHash());
        session.setProcedureSha256(evaluation.procedureHash());
        session.setStartNode(evaluation.startNode());
        session.setStatus(routeHash == null ? GuidanceSessionStatus.ESCALATED : GuidanceSessionStatus.ROUTE_UPDATED);
        session.setLastCalculatedAt(Instant.now());
        GuidanceSession saved = sessionRepository.save(session);
        auditService.record(saved, saved.getIncident(), saved.getUser(), decision, evaluation.input(),
                routeHash, triggeredBy);
        maybeCreateAssistance(saved, evaluation, actor);
        if (routeHash == null) {
            publish(saved, RealtimeEventType.GUIDANCE_ESCALATED,
                    "Guidance session #" + saved.getId() + " escalated after recalculation: "
                            + decision.reason() + ".");
        } else {
            publish(saved, RealtimeEventType.GUIDANCE_ROUTE_UPDATED,
                    "Guidance route updated for session #" + saved.getId() + " after " + triggeredBy + ".");
        }
        return saved;
    }

    private Evaluation evaluate(EmergencyIncident incident, User user) {
        BuildingOccupant occupant = occupantRepository
                .findByBuildingIdAndUserId(incident.getBuilding().getId(), user.getId())
                .orElse(null);
        OccupantLocation location = locationRepository
                .findFirstByOccupantIdAndCurrentTrueOrderByCapturedAtDesc(
                        occupant == null ? -1L : occupant.getId())
                .orElse(null);
        Floor floor = incident.getFloor() != null ? incident.getFloor()
                : location != null && location.getFloor() != null ? location.getFloor()
                : occupant != null ? occupant.getFloor() : null;
        FloorPlan plan = floor == null ? null : planRepository
                .findFirstByFloorIdAndStatusOrderByVersionDesc(floor.getId(), FloorPlanStatus.APPROVED)
                .filter(FloorPlan::isActive)
                .filter(value -> value.getApprovedGraphSha256() != null)
                .orElse(null);
        EvacuationProcedure procedure = procedureService
                .findApproved(incident.getBuilding().getId(), incident.getIncidentType())
                .orElse(null);
        AccessibilityProfile profile = user.getAccessibilityProfile();
        Set<AccessibilityRequirement> requirements = profile == null
                ? Set.of() : new LinkedHashSet<>(profile.getRequirements());
        boolean designated = profile != null && profile.isRequiresDesignatedAssistant();
        if (designated) {
            requirements.add(AccessibilityRequirement.DESIGNATED_ASSISTANCE);
        }
        LocationProvenance provenance = location == null ? null : location.getProvenance();
        NavigationGraph graph = plan == null ? null : graphService.build(plan);
        NavigationNode startNode = resolveStartNode(location, graph);
        NavigationGraphService.RouteContext routeContext = graphService.contextForFloor(
                floor == null ? null : floor.getId(),
                incident.getId(),
                requirements,
                incident.getIncidentType() == com.salamaaccess.backend.enums.IncidentType.FIRE,
                procedure != null && procedure.getAccessibleRoutePolicy() != null
                        && procedure.getAccessibleRoutePolicy().toLowerCase(java.util.Locale.ROOT)
                        .contains("step-free stairs"));
        List<EvacuationDecisionEngine.RouteSummary> summaries = graph == null || startNode == null
                ? List.of()
                : routingService.summaries(graph, routeContext, startNode.getId(),
                        routingService.candidateTargets(graph, ALL_DESTINATIONS));
        EvacuationDecisionEngine.Input input = new EvacuationDecisionEngine.Input(
                incident.getIncidentType(),
                incident.getSeverity(),
                incident.getActivationSource(),
                incident.getBuilding().getId(),
                floor == null ? null : floor.getId(),
                plan != null && plan.getApprovedGraphSha256() != null,
                requirements,
                designated,
                provenance,
                startNode == null ? null : startNode.getId(),
                activeHazards(incident),
                procedureSnapshot(procedure),
                summaries);
        EvacuationDecisionEngine.Decision decision = decisionEngine.decide(input);
        return new Evaluation(floor, plan, graph, startNode, procedure, requirements, provenance,
                routeContext, input, decision,
                plan == null ? null : plan.getApprovedGraphSha256(),
                procedure == null ? null : procedure.getContentSha256());
    }

    private String applyRoute(GuidanceSession session, Evaluation evaluation,
                              EvacuationDecisionEngine.Decision decision, User actor, String triggeredBy) {
        if (!decision.routeRequired() || evaluation.graph() == null || evaluation.startNode() == null) {
            return null;
        }
        Set<Long> targets = routingService.candidateTargets(evaluation.graph(),
                routingService.targetsForOutcome(decision.outcome(), false));

        EvacuationRoutingService.Result result = routingService.route(
                evaluation.graph(), evaluation.routeContext(), evaluation.startNode().getId(), targets);
        if (!result.found()) {
            return null;
        }
        EvacuationRoutingService.Route route = result.route();
        List<GuidanceRoute> previous = routeRepository.findBySessionIdOrderByRouteVersionDesc(session.getId());
        previous.forEach(value -> value.setStatus("SUPERSEDED"));
        GuidanceRoute entity = new GuidanceRoute();
        entity.setSession(session);
        entity.setFloorPlan(evaluation.plan());
        entity.setRouteVersion(previous.stream().mapToInt(GuidanceRoute::getRouteVersion).max().orElse(0) + 1);
        entity.setStatus("ACTIVE");
        entity.setTotalDistanceMeters(route.totalDistanceMeters());
        NavigationNode destination = evaluation.graph().nodes().get(route.targetNodeId());
        entity.setDestinationLabel(destination == null ? "Approved destination" : destination.getLabel());
        entity.setRouteSha256(route.routeSha256());
        entity.setWarnings(join(route.warnings()));
        entity.setCalculatedAt(Instant.now());
        int stepNumber = 1;
        for (EvacuationRoutingService.Hop hop : route.hops()) {
            GuidanceStep step = new GuidanceStep();
            step.setFromNode(evaluation.graph().nodes().get(hop.fromNodeId()));
            step.setToNode(evaluation.graph().nodes().get(hop.toNodeId()));
            step.setEdge(evaluation.graph().edges().get(hop.edgeId()));
            step.setStepNumber(stepNumber++);
            step.setInstruction(hop.instruction());
            step.setDistanceMeters(hop.distanceMeters());
            step.setAccessible(hop.accessible());
            step.setWarnings(join(hop.warnings()));
            entity.addStep(step);
        }
        GuidanceRoute saved = routeRepository.save(entity);
        session.setActiveRoute(saved);
        session.setTargetNode(destination);
        return saved.getRouteSha256();
    }

    private void maybeCreateAssistance(GuidanceSession session, Evaluation evaluation, User actor) {
        if (session.getOutcome() != GuidanceOutcome.EVACUATE_WITH_ASSISTANCE
                && session.getStatus() != GuidanceSessionStatus.ESCALATED) {
            return;
        }
        String notes = session.getStatus() == GuidanceSessionStatus.ESCALATED
                ? "Escalated by deterministic guidance: " + session.getDecisionReason()
                : "Assistance required by approved procedure: " + session.getDecisionReason();
        AssistanceRequest request = assistanceService.ensureForGuidance(session, evaluation.requirements(),
                session.getTargetNode(), evaluation.procedure(), notes);
        session.setAssistanceRequestId(request.getId());
        // An escalated session still needs an assistance request, but its status must remain
        // ESCALATED: no safe route exists and no assisted evacuation may be claimed.
        if (session.getOutcome() == GuidanceOutcome.EVACUATE_WITH_ASSISTANCE
                && session.getStatus() != GuidanceSessionStatus.ESCALATED) {
            session.setStatus(GuidanceSessionStatus.ASSISTANCE_REQUESTED);
            sessionRepository.save(session);
        }
    }

    private List<EvacuationDecisionEngine.ActiveHazard> activeHazards(EmergencyIncident incident) {
        return hazardRepository.findByIncidentIdAndStatusOrderByReportedAtDesc(
                        incident.getId(), HazardStatus.KNOWN_HAZARD).stream()
                .map(hazard -> new EvacuationDecisionEngine.ActiveHazard(
                        hazard.getHazardType(),
                        hazard.getNode() == null ? null : hazard.getNode().getId(),
                        hazard.getEdge() == null ? null : hazard.getEdge().getId()))
                .toList();
    }

    private EvacuationDecisionEngine.ProcedureSnapshot procedureSnapshot(EvacuationProcedure procedure) {
        if (procedure == null) {
            return null;
        }
        String prohibited = procedure.getProhibitedActions() == null ? "" : procedure.getProhibitedActions();
        boolean prohibitedEvacuation = !procedure.isEvacuationAllowed()
                || prohibited.toLowerCase(java.util.Locale.ROOT).contains("do not evacuate")
                || prohibited.toLowerCase(java.util.Locale.ROOT).contains("shelter in place");
        return new EvacuationDecisionEngine.ProcedureSnapshot(
                procedure.getContentSha256(),
                prohibitedEvacuation,
                procedure.getAssistedEvacuationProcedure() != null
                        && !procedure.getAssistedEvacuationProcedure().isBlank(),
                procedure.getRefugeProcedure() != null && !procedure.getRefugeProcedure().isBlank(),
                procedure.getShelterProcedure() != null && !procedure.getShelterProcedure().isBlank(),
                procedure.getApprovedInstructions(),
                procedure.getRefugeProcedure(),
                procedure.getShelterProcedure());
    }

    private NavigationNode resolveStartNode(OccupantLocation location, NavigationGraph graph) {
        if (graph == null || location == null) {
            return null;
        }
        if (location.getNode() != null) {
            NavigationNode node = graph.nodes().get(location.getNode().getId());
            return node != null && node.isTraversable() && node.getHazardStatus() == HazardStatus.CLEAR
                    ? node : null;
        }
        if (location.getRelativeX() == null || location.getRelativeY() == null) {
            return null;
        }
        return graph.nodes().values().stream()
                .filter(node -> node.isTraversable() && node.getHazardStatus() == HazardStatus.CLEAR)
                .map(node -> java.util.Map.entry(node, distance(location, node)))
                .filter(entry -> entry.getValue() <= MAX_LOCATION_SNAP_DISTANCE)
                .min(Comparator.<java.util.Map.Entry<NavigationNode, Double>>comparingDouble(
                                java.util.Map.Entry::getValue)
                        .thenComparingLong(entry -> entry.getKey().getId()))
                .map(java.util.Map.Entry::getKey)
                .orElse(null);
    }

    private double distance(OccupantLocation location, NavigationNode node) {
        double dx = location.getRelativeX() - node.getRelativeX();
        double dy = location.getRelativeY() - node.getRelativeY();
        return Math.sqrt(dx * dx + dy * dy);
    }

    private EvacuationDecisionEngine.Input snapshotFor(GuidanceSession session) {
        Evaluation evaluation = evaluate(session.getIncident(), session.getUser());
        return evaluation.input();
    }

    private GuidanceSessionStatus statusFor(GuidanceOutcome outcome) {
        return switch (outcome) {
            case EVACUATE_INDEPENDENTLY -> GuidanceSessionStatus.ACTIVE;
            case EVACUATE_WITH_ASSISTANCE -> GuidanceSessionStatus.ASSISTANCE_REQUESTED;
            case MOVE_TO_DESIGNATED_REFUGE -> GuidanceSessionStatus.REFUGE_ASSIGNED;
            default -> GuidanceSessionStatus.ESCALATED;
        };
    }

    private void publish(GuidanceSession session, RealtimeEventType type, String message) {
        realtimeEventService.publish(RealtimeEvent.of(
                type,
                session.getIncident().getId(),
                session.getIncident().getBuilding().getId(),
                session.getId(),
                session.getStatus().name(),
                session.getFloor() == null ? null : session.getFloor().getLabel(),
                message));
    }

    private GuidanceSession require(Long id) {
        return sessionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Guidance session", id));
    }

    private boolean isPrivileged(User user) {
        return user.getRole() == Role.ADMIN || user.getRole() == Role.RESPONDER;
    }

    private String join(List<String> values) {
        return values == null || values.isEmpty() ? null
                : values.stream().collect(Collectors.joining(" | "));
    }

    private record Evaluation(
            Floor floor,
            FloorPlan plan,
            NavigationGraph graph,
            NavigationNode startNode,
            EvacuationProcedure procedure,
            Set<AccessibilityRequirement> requirements,
            LocationProvenance provenance,
            NavigationGraphService.RouteContext routeContext,
            EvacuationDecisionEngine.Input input,
            EvacuationDecisionEngine.Decision decision,
            String planHash,
            String procedureHash
    ) {
    }
}
