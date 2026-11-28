package com.salamaaccess.backend.service;

import com.salamaaccess.backend.config.GuidanceProperties;
import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.GuidanceRoute;
import com.salamaaccess.backend.entity.GuidanceSession;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.OccupantLocation;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.GuidanceSessionStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.GuidanceDecisionAuditRepository;
import com.salamaaccess.backend.repository.GuidanceRouteRepository;
import com.salamaaccess.backend.repository.GuidanceSessionRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.OccupantLocationRepository;
import com.salamaaccess.backend.service.evacuation.EvacuationDecisionEngine;
import com.salamaaccess.backend.service.navigation.EvacuationRoutingService;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.service.navigation.NavigationGraphService;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GuidanceOrchestratorTest {

    private GuidanceSessionRepository sessionRepository;
    private GuidanceRouteRepository routeRepository;
    private GuidanceAuditService auditService;
    private GuidanceAssistanceService assistanceService;
    private EvacuationDecisionEngine decisionEngine;
    private EvacuationRoutingService routingService;
    private RealtimeEventService realtimeEventService;
    private GuidanceOrchestrator orchestrator;
    private Building building;
    private Floor floor;
    private User occupantUser;
    private BuildingOccupant occupant;
    private NavigationGraph graph;
    private NavigationNode startNode;
    private NavigationNode exitNode;
    private EvacuationProcedure procedure;

    @BeforeEach
    void setUp() {
        sessionRepository = mock(GuidanceSessionRepository.class);
        routeRepository = mock(GuidanceRouteRepository.class);
        auditService = mock(GuidanceAuditService.class);
        assistanceService = mock(GuidanceAssistanceService.class);
        decisionEngine = mock(EvacuationDecisionEngine.class);
        routingService = mock(EvacuationRoutingService.class);
        realtimeEventService = mock(RealtimeEventService.class);

        BuildingOccupantRepository occupantRepository = mock(BuildingOccupantRepository.class);
        OccupantLocationRepository locationRepository = mock(OccupantLocationRepository.class);
        FloorPlanRepository planRepository = mock(FloorPlanRepository.class);
        HazardEventRepository hazardRepository = mock(HazardEventRepository.class);
        EvacuationProcedureService procedureService = mock(EvacuationProcedureService.class);
        NavigationGraphService graphService = mock(NavigationGraphService.class);
        CurrentUserService currentUserService = mock(CurrentUserService.class);

        building = new Building();
        ReflectionTestUtils.setField(building, "id", 2L);
        building.setName("Guidance Building");
        floor = new Floor();
        ReflectionTestUtils.setField(floor, "id", 3L);
        floor.setLabel("Third floor");
        floor.setBuilding(building);

        occupantUser = new User();
        ReflectionTestUtils.setField(occupantUser, "id", 7L);
        occupantUser.setFirstName("Amina");
        occupantUser.setLastName("Otieno");
        AccessibilityProfile profile = new AccessibilityProfile();
        profile.setRequirements(new java.util.LinkedHashSet<>(Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)));
        occupantUser.setAccessibilityProfile(profile);

        occupant = new BuildingOccupant();
        ReflectionTestUtils.setField(occupant, "id", 6L);
        occupant.setBuilding(building);
        occupant.setUser(occupantUser);
        occupant.setFloor(floor);

        OccupantLocation location = new OccupantLocation();
        ReflectionTestUtils.setField(location, "id", 8L);
        location.setOccupant(occupant);
        location.setFloor(floor);
        location.setRelativeX(0.1);
        location.setRelativeY(0.1);
        location.setProvenance(LocationProvenance.MANUALLY_REPORTED);
        location.setCurrent(true);

        FloorPlan plan = new FloorPlan();
        ReflectionTestUtils.setField(plan, "id", 9L);
        plan.setFloor(floor);
        plan.setStatus(FloorPlanStatus.APPROVED);
        plan.setActive(true);
        plan.setApprovedGraphSha256("plan-hash");

        startNode = node(10L, "Start", NavigationNodeType.CORRIDOR);
        exitNode = node(11L, "Exit", NavigationNodeType.EMERGENCY_EXIT);
        NavigationEdge edge = new NavigationEdge();
        ReflectionTestUtils.setField(edge, "id", 12L);
        edge.setFloorPlan(plan);
        edge.setFromNode(startNode);
        edge.setToNode(exitNode);
        edge.setDistanceMeters(10.0);
        edge.setConnectionType(ConnectionType.CORRIDOR);
        edge.setBidirectional(true);
        edge.setWheelchairAccessible(true);
        edge.setStepFree(true);
        edge.setVerificationStatus(VerificationStatus.VERIFIED);
        edge.setApprovalStatus(ApprovalStatus.APPROVED);
        edge.setHazardStatus(HazardStatus.CLEAR);
        graph = NavigationGraph.of(9L, List.of(startNode, exitNode), List.of(edge));

        procedure = new EvacuationProcedure();
        ReflectionTestUtils.setField(procedure, "id", 13L);
        procedure.setBuilding(building);
        procedure.setIncidentType(IncidentType.FIRE);
        procedure.setApprovedInstructions("Use the verified exit");
        procedure.setAssistedEvacuationProcedure("Assist if needed");
        procedure.setRefugeProcedure("Go to refuge");
        procedure.setContentSha256("procedure-hash");

        when(occupantRepository.findByBuildingIdAndFloorIdOrderByCreatedAtAsc(2L, 3L))
                .thenReturn(List.of(occupant));
        when(occupantRepository.findByBuildingIdAndUserId(2L, 7L)).thenReturn(Optional.of(occupant));
        when(locationRepository.findFirstByOccupantIdAndCurrentTrueOrderByCapturedAtDesc(6L))
                .thenReturn(Optional.of(location));
        when(planRepository.findFirstByFloorIdAndStatusOrderByVersionDesc(3L, FloorPlanStatus.APPROVED))
                .thenReturn(Optional.of(plan));
        when(procedureService.findApproved(2L, IncidentType.FIRE)).thenReturn(Optional.of(procedure));
        when(graphService.build(plan)).thenReturn(graph);
        when(graphService.contextForFloor(eq(3L), eq(5L), any(), eq(true), eq(false)))
                .thenReturn(NavigationGraphService.RouteContext.none());
        when(hazardRepository.findByIncidentIdAndStatusOrderByReportedAtDesc(eq(5L), any()))
                .thenReturn(List.of());
        when(sessionRepository.save(any(GuidanceSession.class))).thenAnswer(invocation -> {
            GuidanceSession session = invocation.getArgument(0);
            if (session.getId() == null) {
                ReflectionTestUtils.setField(session, "id", 20L);
            }
            return session;
        });
        when(routeRepository.findBySessionIdOrderByRouteVersionDesc(20L)).thenReturn(List.of());
        when(routeRepository.save(any(GuidanceRoute.class))).thenAnswer(invocation -> {
            GuidanceRoute route = invocation.getArgument(0);
            if (route.getId() == null) {
                ReflectionTestUtils.setField(route, "id", 21L);
            }
            if (route.getRouteSha256() == null) {
                route.setRouteSha256("route-hash");
            }
            return route;
        });

        orchestrator = new GuidanceOrchestrator(new GuidanceProperties(true, "SIMULATED", false),
                sessionRepository, routeRepository, mock(GuidanceDecisionAuditRepository.class),
                planRepository, occupantRepository, locationRepository, hazardRepository, procedureService,
                graphService, routingService, decisionEngine, auditService, assistanceService,
                currentUserService, realtimeEventService);
    }

    @Test
    void activationCreatesOneSessionWithDeterministicAuditAndNoAssistance() {
        stubDecision(GuidanceOutcome.EVACUATE_INDEPENDENTLY, "R40_ACCESSIBLE_ROUTE", true);
        stubRouteFound();

        orchestrator.onIncidentActivated(incident(IncidentStatus.ACTIVE), mock(User.class));

        ArgumentCaptor<GuidanceSession> sessionCaptor = ArgumentCaptor.forClass(GuidanceSession.class);
        verify(sessionRepository, atLeastOnce()).save(sessionCaptor.capture());
        GuidanceSession session = sessionCaptor.getAllValues()
                .get(sessionCaptor.getAllValues().size() - 1);
        assertThat(session.getOutcome()).isEqualTo(GuidanceOutcome.EVACUATE_INDEPENDENTLY);
        assertThat(session.getStatus()).isEqualTo(GuidanceSessionStatus.ACTIVE);
        assertThat(session.getPlanSha256()).isEqualTo("plan-hash");
        assertThat(session.getProcedureSha256()).isEqualTo("procedure-hash");
        assertThat(session.getActiveRoute()).isNotNull();
        assertThat(session.getActiveRoute().getSteps()).hasSize(1);
        verify(auditService).record(eq(session), any(), eq(occupantUser), any(), any(),
                eq("route-hash"), eq("ACTIVATION"));
        verify(assistanceService, never()).ensureForGuidance(any(), any(), any(), any(), any());
        verify(realtimeEventService).publish(any());
    }

    @Test
    void disabledFeatureDoesNotCreateSessions() {
        orchestrator = new GuidanceOrchestrator(new GuidanceProperties(false, "SIMULATED", false),
                sessionRepository, routeRepository, mock(GuidanceDecisionAuditRepository.class),
                mock(FloorPlanRepository.class), mock(BuildingOccupantRepository.class),
                mock(OccupantLocationRepository.class), mock(HazardEventRepository.class),
                mock(EvacuationProcedureService.class), mock(NavigationGraphService.class),
                routingService, decisionEngine, auditService, assistanceService,
                mock(CurrentUserService.class), realtimeEventService);

        orchestrator.onIncidentActivated(incident(IncidentStatus.ACTIVE), mock(User.class));

        verify(sessionRepository, never()).save(any());
        verify(realtimeEventService, never()).publish(any());
    }

    @Test
    void recalculationAfterHazardEscalatesAndAuditsNewDecision() {
        stubDecision(GuidanceOutcome.EVACUATE_INDEPENDENTLY, "R40_ACCESSIBLE_ROUTE", true);
        stubRouteFound();
        orchestrator.onIncidentActivated(incident(IncidentStatus.ACTIVE), mock(User.class));
        ArgumentCaptor<GuidanceSession> sessionCaptor = ArgumentCaptor.forClass(GuidanceSession.class);
        verify(sessionRepository, atLeastOnce()).save(sessionCaptor.capture());
        GuidanceSession session = sessionCaptor.getValue();
        when(sessionRepository.findByIncidentIdOrderByCreatedAtAsc(5L)).thenReturn(List.of(session));

        EvacuationDecisionEngine.Decision escalated = new EvacuationDecisionEngine.Decision(
                GuidanceOutcome.HUMAN_RESPONSE_REQUIRED, "R50_NO_SAFE_ROUTE",
                "No eligible route exists after the safety filter", List.of(), false);
        when(decisionEngine.decide(any())).thenReturn(escalated);
        AssistanceRequest assistance = new AssistanceRequest();
        ReflectionTestUtils.setField(assistance, "id", 30L);
        when(assistanceService.ensureForGuidance(any(), any(), any(), any(), any())).thenReturn(assistance);

        orchestrator.recalculateForIncident(5L, "HAZARD_ACTIVATED");

        assertThat(session.getStatus()).isEqualTo(GuidanceSessionStatus.ESCALATED);
        assertThat(session.getRuleId()).isEqualTo("R50_NO_SAFE_ROUTE");
        assertThat(session.getAssistanceRequestId()).isEqualTo(30L);
        verify(auditService, times(2)).record(eq(session), any(), eq(occupantUser), any(), any(),
                any(), any());
        verify(auditService).record(eq(session), any(), eq(occupantUser), any(), any(),
                eq(null), eq("HAZARD_ACTIVATED"));
    }

    @Test
    void assistanceOutcomeWithoutRouteRemainsEscalatedAfterRecalculation() {
        stubDecision(GuidanceOutcome.EVACUATE_WITH_ASSISTANCE, "R20_ASSISTANCE_REQUIRED", true);
        stubRouteFound();
        AssistanceRequest assistance = new AssistanceRequest();
        ReflectionTestUtils.setField(assistance, "id", 30L);
        when(assistanceService.ensureForGuidance(any(), any(), any(), any(), any())).thenReturn(assistance);
        orchestrator.onIncidentActivated(incident(IncidentStatus.ACTIVE), mock(User.class));
        ArgumentCaptor<GuidanceSession> sessionCaptor = ArgumentCaptor.forClass(GuidanceSession.class);
        verify(sessionRepository, atLeastOnce()).save(sessionCaptor.capture());
        GuidanceSession session = sessionCaptor.getValue();
        when(sessionRepository.findByIncidentIdOrderByCreatedAtAsc(5L)).thenReturn(List.of(session));
        when(routingService.route(eq(graph), any(), eq(10L), eq(Set.of(11L))))
                .thenReturn(EvacuationRoutingService.Result.none("route blocked by hazard"));

        orchestrator.recalculateForIncident(5L, "HAZARD_ACTIVATED");

        assertThat(session.getStatus()).isEqualTo(GuidanceSessionStatus.ESCALATED);
        assertThat(session.getAssistanceRequestId()).isEqualTo(30L);
        assertThat(session.getRuleId()).isEqualTo("R20_ASSISTANCE_REQUIRED");
    }

    private void stubDecision(GuidanceOutcome outcome, String ruleId, boolean routeRequired) {
        when(decisionEngine.decide(any())).thenReturn(new EvacuationDecisionEngine.Decision(
                outcome, ruleId, "Reason", List.of("notice"), routeRequired));
    }

    private void stubRouteFound() {
        EvacuationRoutingService.Hop hop = new EvacuationRoutingService.Hop(
                10L, 11L, 12L, ConnectionType.CORRIDOR, 10.0, "Follow corridor", true, false, List.of());
        EvacuationRoutingService.Route route = new EvacuationRoutingService.Route(
                10L, 11L, NavigationNodeType.EMERGENCY_EXIT, List.of(hop), 10.0,
                "route-hash", true, false, List.of("notice"));
        when(routingService.summaries(any(), any(), eq(10L), any())).thenReturn(List.of(
                new EvacuationDecisionEngine.RouteSummary(11L, NavigationNodeType.EMERGENCY_EXIT, 10.0, true, false)));
        when(routingService.candidateTargets(eq(graph), any())).thenReturn(Set.of(11L));
        when(routingService.targetsForOutcome(any(), eq(false))).thenReturn(Set.of(NavigationNodeType.EMERGENCY_EXIT));
        when(routingService.route(eq(graph), any(), eq(10L), eq(Set.of(11L))))
                .thenReturn(EvacuationRoutingService.Result.found(route));
    }

    private com.salamaaccess.backend.entity.EmergencyIncident incident(IncidentStatus status) {
        com.salamaaccess.backend.entity.EmergencyIncident incident = new com.salamaaccess.backend.entity.EmergencyIncident();
        ReflectionTestUtils.setField(incident, "id", 5L);
        incident.setBuilding(building);
        incident.setFloor(floor);
        incident.setReportedBy(occupantUser);
        incident.setIncidentType(IncidentType.FIRE);
        incident.setSeverity(SeverityLevel.HIGH);
        incident.setStatus(status);
        return incident;
    }

    private NavigationNode node(Long id, String label, NavigationNodeType type) {
        NavigationNode node = new NavigationNode();
        ReflectionTestUtils.setField(node, "id", id);
        node.setLabel(label);
        node.setNodeType(type);
        node.setRelativeX(0.1);
        node.setRelativeY(0.1);
        node.setTraversable(true);
        node.setWheelchairAccessible(true);
        node.setStepFree(true);
        node.setVerificationStatus(VerificationStatus.VERIFIED);
        node.setApprovalStatus(ApprovalStatus.APPROVED);
        node.setHazardStatus(HazardStatus.CLEAR);
        return node;
    }
}
