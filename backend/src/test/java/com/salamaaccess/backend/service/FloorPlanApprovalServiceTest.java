package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.FloorPlanApprovalRequest;
import com.salamaaccess.backend.dto.response.FloorPlanResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.FloorPlanFileType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.ProcedureStatus;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.repository.EvacuationPointRepository;
import com.salamaaccess.backend.repository.EvacuationProcedureRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.service.navigation.NavigationGraphService;
import com.salamaaccess.backend.service.storage.FloorPlanStorageService;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FloorPlanApprovalServiceTest {

    private FloorPlanRepository planRepository;
    private EvacuationProcedureRepository procedureRepository;
    private NavigationGraphService graphService;
    private RealtimeEventService realtimeEventService;
    private FloorPlanService service;
    private SalamaAccessUserDetails principal;
    private User admin;
    private Building building;
    private Floor floor;
    private FloorPlan plan;

    @BeforeEach
    void setUp() {
        planRepository = mock(FloorPlanRepository.class);
        procedureRepository = mock(EvacuationProcedureRepository.class);
        graphService = mock(NavigationGraphService.class);
        realtimeEventService = mock(RealtimeEventService.class);
        BuildingAccessService accessService = mock(BuildingAccessService.class);
        CurrentUserService currentUserService = mock(CurrentUserService.class);
        principal = mock(SalamaAccessUserDetails.class);

        admin = new User();
        ReflectionTestUtils.setField(admin, "id", 1L);
        admin.setRole(Role.ADMIN);

        building = new Building();
        ReflectionTestUtils.setField(building, "id", 2L);
        building.setAdministrator(admin);
        building.setName("Test Building");

        floor = new Floor();
        ReflectionTestUtils.setField(floor, "id", 3L);
        floor.setBuilding(building);
        floor.setLabel("Third floor");

        plan = verifiedPlan(10L, FloorPlanStatus.PENDING_VERIFICATION);
        when(currentUserService.require(principal)).thenReturn(admin);
        when(planRepository.findById(10L)).thenReturn(Optional.of(plan));
        when(accessService.requireAdminPlan(admin, plan)).thenReturn(building);
        when(planRepository.save(any(FloorPlan.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(planRepository.findByFloorIdAndStatusOrderByVersionDesc(3L, FloorPlanStatus.APPROVED))
                .thenReturn(List.of());
        when(procedureRepository.findFirstByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
                2L, IncidentType.FIRE, ProcedureStatus.APPROVED)).thenReturn(Optional.of(procedure()));

        service = new FloorPlanService(planRepository, mock(FloorRepository.class),
                mock(NavigationNodeRepository.class), mock(NavigationEdgeRepository.class), procedureRepository,
                mock(EvacuationPointRepository.class), accessService, currentUserService,
                mock(FloorPlanStorageService.class), graphService, realtimeEventService);
    }

    @Test
    void approvalActivatesPlanAndRecordsGraphHash() {
        when(graphService.build(plan)).thenReturn(validGraph());

        FloorPlanResponse response = service.approve(principal, 10L, new FloorPlanApprovalRequest("Checked"));

        assertThat(response.status()).isEqualTo(FloorPlanStatus.APPROVED);
        assertThat(response.active()).isTrue();
        assertThat(response.approvedGraphSha256()).isNotBlank();
        assertThat(plan.getApprovedBy()).isSameAs(admin);
        verify(realtimeEventService).publish(any());
    }

    @Test
    void approvalArchivesThePreviousApprovedVersion() {
        FloorPlan previous = verifiedPlan(9L, FloorPlanStatus.APPROVED);
        previous.setActive(true);
        when(planRepository.findByFloorIdAndStatusOrderByVersionDesc(3L, FloorPlanStatus.APPROVED))
                .thenReturn(List.of(previous));
        when(graphService.build(plan)).thenReturn(validGraph());

        service.approve(principal, 10L, new FloorPlanApprovalRequest("Checked"));

        assertThat(previous.getStatus()).isEqualTo(FloorPlanStatus.ARCHIVED);
        assertThat(previous.isActive()).isFalse();
        assertThat(previous.getRetiredAt()).isNotNull();
    }

    @Test
    void approvalRejectsUnverifiedGraphData() {
        NavigationNode start = node(20L, "Start", NavigationNodeType.CORRIDOR);
        start.setVerificationStatus(VerificationStatus.UNVERIFIED);
        NavigationNode exit = node(21L, "Exit", NavigationNodeType.EMERGENCY_EXIT);
        NavigationEdge edge = edge(30L, start, exit);
        when(graphService.build(plan)).thenReturn(NavigationGraph.of(10L, List.of(start, exit), List.of(edge)));

        assertThatThrownBy(() -> service.approve(principal, 10L, new FloorPlanApprovalRequest("Checked")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("verified, approved and hazard-free");
        verify(realtimeEventService, never()).publish(any());
    }

    @Test
    void draftPlanCannotBeApproved() {
        plan.setStatus(FloorPlanStatus.DRAFT);
        when(graphService.build(plan)).thenReturn(validGraph());

        assertThatThrownBy(() -> service.approve(principal, 10L, new FloorPlanApprovalRequest("Checked")))
                .isInstanceOf(com.salamaaccess.backend.exception.ConflictException.class);
    }

    private FloorPlan verifiedPlan(Long id, FloorPlanStatus status) {
        FloorPlan plan = new FloorPlan();
        ReflectionTestUtils.setField(plan, "id", id);
        plan.setFloor(floor);
        plan.setUploadedBy(admin);
        plan.setVersion(1);
        plan.setLabel("Test plan");
        plan.setFileType(FloorPlanFileType.PNG);
        plan.setContentType("image/png");
        plan.setStorageKey("test-plan.png");
        plan.setOriginalFilename("test-plan.png");
        plan.setFileSize(100);
        plan.setCoordinateWidth(800);
        plan.setCoordinateHeight(590);
        plan.setContentSha256("content-hash");
        plan.setStatus(status);
        return plan;
    }

    private EvacuationProcedure procedure() {
        EvacuationProcedure procedure = new EvacuationProcedure();
        ReflectionTestUtils.setField(procedure, "id", 40L);
        procedure.setBuilding(building);
        procedure.setIncidentType(IncidentType.FIRE);
        procedure.setStatus(ProcedureStatus.APPROVED);
        procedure.setApprovedInstructions("Use the verified exit");
        procedure.setContentSha256("procedure-hash");
        return procedure;
    }

    private NavigationGraph validGraph() {
        NavigationNode start = node(20L, "Start", NavigationNodeType.CORRIDOR);
        NavigationNode exit = node(21L, "Exit", NavigationNodeType.EMERGENCY_EXIT);
        return NavigationGraph.of(10L, List.of(start, exit), List.of(edge(30L, start, exit)));
    }

    private NavigationNode node(Long id, String label, NavigationNodeType type) {
        NavigationNode node = new NavigationNode();
        ReflectionTestUtils.setField(node, "id", id);
        node.setFloorPlan(plan);
        node.setLabel(label);
        node.setNodeType(type);
        node.setRelativeX(0.1);
        node.setRelativeY(0.1);
        node.setTraversable(true);
        node.setVerificationStatus(VerificationStatus.VERIFIED);
        node.setApprovalStatus(ApprovalStatus.APPROVED);
        node.setHazardStatus(HazardStatus.CLEAR);
        return node;
    }

    private NavigationEdge edge(Long id, NavigationNode from, NavigationNode to) {
        NavigationEdge edge = new NavigationEdge();
        ReflectionTestUtils.setField(edge, "id", id);
        edge.setFloorPlan(plan);
        edge.setFromNode(from);
        edge.setToNode(to);
        edge.setDistanceMeters(10.0);
        edge.setConnectionType(ConnectionType.CORRIDOR);
        edge.setVerificationStatus(VerificationStatus.VERIFIED);
        edge.setApprovalStatus(ApprovalStatus.APPROVED);
        edge.setHazardStatus(HazardStatus.CLEAR);
        return edge;
    }
}
