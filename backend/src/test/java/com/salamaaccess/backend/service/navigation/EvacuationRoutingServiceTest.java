package com.salamaaccess.backend.service.navigation;

import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class EvacuationRoutingServiceTest {

    private final NavigationGraphService graphService = new NavigationGraphService(
            mock(FloorPlanRepository.class), mock(NavigationNodeRepository.class),
            mock(NavigationEdgeRepository.class), mock(HazardEventRepository.class));
    private final EvacuationRoutingService routingService = new EvacuationRoutingService(graphService);

    @Test
    void ordinaryLiftEdgesAreExcludedBeforeSearch() {
        NavigationNode start = node(1L, "Start", NavigationNodeType.CORRIDOR, true, true, false);
        NavigationNode refuge = node(2L, "Refuge", NavigationNodeType.REFUGE_AREA, true, true, false);
        NavigationNode exit = node(3L, "Exit", NavigationNodeType.EMERGENCY_EXIT, true, true, false);
        NavigationEdge lift = edge(10L, start, exit, ConnectionType.LIFT, 1.0, true, false);
        NavigationEdge first = edge(11L, start, refuge, ConnectionType.CORRIDOR, 20.0, true, false);
        NavigationEdge second = edge(12L, refuge, exit, ConnectionType.CORRIDOR, 5.0, true, false);
        NavigationGraph graph = graph(start, refuge, exit, lift, first, second);

        EvacuationRoutingService.Result result = routingService.route(
                graph, NavigationGraphService.RouteContext.none(), 1L, Set.of(3L));

        assertThat(result.found()).isTrue();
        assertThat(result.route().hops()).extracting(EvacuationRoutingService.Hop::edgeId)
                .containsExactly(11L, 12L);
        assertThat(result.route().hops()).extracting(EvacuationRoutingService.Hop::connectionType)
                .doesNotContain(ConnectionType.LIFT);
    }

    @Test
    void blockedEdgeRemovesTheOnlyRoute() {
        NavigationNode start = node(1L, "Start", NavigationNodeType.CORRIDOR, true, true, false);
        NavigationNode exit = node(2L, "Exit", NavigationNodeType.EMERGENCY_EXIT, true, true, false);
        NavigationEdge corridor = edge(10L, start, exit, ConnectionType.CORRIDOR, 5.0, true, false);
        NavigationGraph graph = graph(start, exit, corridor);
        NavigationGraphService.RouteContext blocked = new NavigationGraphService.RouteContext(
                Set.of(), false, false, Set.of(), Set.of(10L));

        EvacuationRoutingService.Result result = routingService.route(graph, blocked, 1L, Set.of(2L));

        assertThat(result.found()).isFalse();
        assertThat(result.reason()).contains("No eligible route");
    }

    @Test
    void staircasesRequireAnExplicitStepFreePolicyForMobilityNeeds() {
        NavigationNode start = node(1L, "Start", NavigationNodeType.CORRIDOR, true, true, false);
        NavigationNode exit = node(2L, "Stair Exit", NavigationNodeType.EMERGENCY_EXIT, true, true, false);
        NavigationEdge stairs = edge(10L, start, exit, ConnectionType.STAIRCASE, 5.0, true, true);
        NavigationGraph graph = graph(start, exit, stairs);
        Set<AccessibilityRequirement> mobility = Set.of(AccessibilityRequirement.MOBILITY_ASSISTANCE);

        NavigationGraphService.RouteContext denied = new NavigationGraphService.RouteContext(
                mobility, true, false, Set.of(), Set.of());
        NavigationGraphService.RouteContext allowed = new NavigationGraphService.RouteContext(
                mobility, true, true, Set.of(), Set.of());

        assertThat(routingService.route(graph, denied, 1L, Set.of(2L)).found()).isFalse();
        assertThat(routingService.route(graph, allowed, 1L, Set.of(2L)).found()).isTrue();
    }

    @Test
    void passingThroughRefugeDoesNotMakeExitRouteAssisted() {
        NavigationNode start = node(1L, "Start", NavigationNodeType.CORRIDOR, true, true, false);
        NavigationNode refuge = node(2L, "Refuge", NavigationNodeType.REFUGE_AREA, true, true, true);
        NavigationNode exit = node(3L, "Exit", NavigationNodeType.ACCESSIBLE_EXIT, true, true, false);
        NavigationEdge first = edge(10L, start, refuge, ConnectionType.CORRIDOR, 5.0, true, true);
        NavigationEdge second = edge(11L, refuge, exit, ConnectionType.CORRIDOR, 5.0, true, true);
        NavigationGraph graph = graph(start, refuge, exit, first, second);

        EvacuationRoutingService.Result result = routingService.route(
                graph, NavigationGraphService.RouteContext.none(), 1L, Set.of(3L));

        assertThat(result.found()).isTrue();
        assertThat(result.route().hops()).extracting(EvacuationRoutingService.Hop::edgeId)
                .containsExactly(10L, 11L);
        assertThat(result.route().requiresAssistance()).isFalse();
    }

    @Test
    void routeHashIsDeterministic() {
        NavigationNode start = node(1L, "Start", NavigationNodeType.CORRIDOR, true, true, false);
        NavigationNode exit = node(2L, "Exit", NavigationNodeType.EMERGENCY_EXIT, true, true, false);
        NavigationEdge corridor = edge(10L, start, exit, ConnectionType.CORRIDOR, 5.0, true, false);
        NavigationGraph graph = graph(start, exit, corridor);

        EvacuationRoutingService.Result first = routingService.route(
                graph, NavigationGraphService.RouteContext.none(), 1L, Set.of(2L));
        EvacuationRoutingService.Result second = routingService.route(
                graph, NavigationGraphService.RouteContext.none(), 1L, Set.of(2L));

        assertThat(first.route().routeSha256()).isEqualTo(second.route().routeSha256());
    }

    private NavigationGraph graph(NavigationNode first, NavigationNode second, NavigationEdge... edges) {
        return NavigationGraph.of(99L, List.of(first, second), List.of(edges));
    }

    private NavigationGraph graph(NavigationNode first, NavigationNode second, NavigationNode third,
                                  NavigationEdge... edges) {
        return NavigationGraph.of(99L, List.of(first, second, third), List.of(edges));
    }

    private NavigationNode node(Long id, String label, NavigationNodeType type,
                                boolean stepFree, boolean wheelchairAccessible, boolean assistance) {
        NavigationNode node = new NavigationNode();
        ReflectionTestUtils.setField(node, "id", id);
        node.setFloorPlan(new FloorPlan());
        node.setLabel(label);
        node.setNodeType(type);
        node.setRelativeX(0.1);
        node.setRelativeY(0.1);
        node.setTraversable(true);
        node.setStepFree(stepFree);
        node.setWheelchairAccessible(wheelchairAccessible);
        node.setRequiresAssistance(assistance);
        node.setVerificationStatus(VerificationStatus.VERIFIED);
        node.setApprovalStatus(ApprovalStatus.APPROVED);
        node.setHazardStatus(HazardStatus.CLEAR);
        return node;
    }

    private NavigationEdge edge(Long id, NavigationNode from, NavigationNode to, ConnectionType type,
                                double distance, boolean stepFree, boolean wheelchairAccessible) {
        NavigationEdge edge = new NavigationEdge();
        ReflectionTestUtils.setField(edge, "id", id);
        edge.setFloorPlan(new FloorPlan());
        edge.setFromNode(from);
        edge.setToNode(to);
        edge.setDistanceMeters(distance);
        edge.setConnectionType(type);
        edge.setBidirectional(true);
        edge.setStepFree(stepFree);
        edge.setWheelchairAccessible(wheelchairAccessible);
        edge.setOrdinaryLift(type == ConnectionType.LIFT);
        edge.setVerificationStatus(VerificationStatus.VERIFIED);
        edge.setApprovalStatus(ApprovalStatus.APPROVED);
        edge.setHazardStatus(HazardStatus.CLEAR);
        return edge;
    }
}
