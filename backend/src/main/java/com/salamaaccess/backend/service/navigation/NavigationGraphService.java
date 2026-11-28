package com.salamaaccess.backend.service.navigation;

import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Loads plan versions and applies the safety filter before any route search.
 * There is deliberately no operational fallback to unverified graph data.
 */
@Service
public class NavigationGraphService {

    public static final List<HazardStatus> ACTIVE_HAZARDS =
            List.of(HazardStatus.KNOWN_HAZARD, HazardStatus.BLOCKED, HazardStatus.UNKNOWN);

    /** Requirements and policy inputs for the pre-search eligibility filter. */
    public record RouteContext(
            Set<AccessibilityRequirement> requirements,
            boolean fire,
            boolean stepFreeStairsAllowed,
            Set<Long> blockedNodeIds,
            Set<Long> blockedEdgeIds
    ) {
        public RouteContext {
            requirements = requirements == null ? Set.of() : Set.copyOf(requirements);
            blockedNodeIds = blockedNodeIds == null ? Set.of() : Set.copyOf(blockedNodeIds);
            blockedEdgeIds = blockedEdgeIds == null ? Set.of() : Set.copyOf(blockedEdgeIds);
        }

        public boolean hasMobilityRequirement() {
            return requirements.contains(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)
                    || requirements.contains(AccessibilityRequirement.MOBILITY_ASSISTANCE);
        }

        public boolean hasWheelchairRequirement() {
            return requirements.contains(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE);
        }

        public static RouteContext none() {
            return new RouteContext(Set.of(), false, false, Set.of(), Set.of());
        }
    }

    private final FloorPlanRepository floorPlanRepository;
    private final NavigationNodeRepository nodeRepository;
    private final NavigationEdgeRepository edgeRepository;
    private final HazardEventRepository hazardEventRepository;

    public NavigationGraphService(FloorPlanRepository floorPlanRepository,
                                  NavigationNodeRepository nodeRepository,
                                  NavigationEdgeRepository edgeRepository,
                                  HazardEventRepository hazardEventRepository) {
        this.floorPlanRepository = floorPlanRepository;
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
        this.hazardEventRepository = hazardEventRepository;
    }

    @Transactional(readOnly = true)
    public NavigationGraph loadApproved(Long planId) {
        FloorPlan plan = floorPlanRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor plan", planId));
        if (plan.getStatus() != com.salamaaccess.backend.enums.FloorPlanStatus.APPROVED
                || !plan.isActive() || plan.getApprovedGraphSha256() == null) {
            throw new IllegalStateException("Operational guidance requires an approved floor-plan version");
        }
        return build(plan);
    }

    @Transactional(readOnly = true)
    public NavigationGraph loadDraft(Long planId) {
        FloorPlan plan = floorPlanRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor plan", planId));
        return build(plan);
    }

    @Transactional(readOnly = true)
    public NavigationGraph loadApprovedForFloor(Long floorId) {
        FloorPlan plan = floorPlanRepository.findFirstByFloorIdAndStatusOrderByVersionDesc(
                        floorId, com.salamaaccess.backend.enums.FloorPlanStatus.APPROVED)
                .orElseThrow(() -> new ResourceNotFoundException("Approved floor plan for floor", floorId));
        if (plan.getApprovedGraphSha256() == null) {
            throw new IllegalStateException("The approved floor plan has no graph hash");
        }
        return build(plan);
    }

    @Transactional(readOnly = true)
    public NavigationGraph build(FloorPlan plan) {
        return NavigationGraph.of(plan.getId(),
                nodeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()),
                edgeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()));
    }

    @Transactional(readOnly = true)
    public RouteContext contextForFloor(Long floorId, Long incidentId,
                                        Set<AccessibilityRequirement> requirements,
                                        boolean fire, boolean stepFreeStairsAllowed) {
        Set<Long> blockedNodes = new java.util.LinkedHashSet<>();
        Set<Long> blockedEdges = new java.util.LinkedHashSet<>();
        List<HazardEvent> hazards = incidentId == null
                ? hazardEventRepository.findByFloorIdAndStatusInOrderByReportedAtDesc(floorId, ACTIVE_HAZARDS)
                : hazardEventRepository.findByIncidentIdAndStatusOrderByReportedAtDesc(incidentId, HazardStatus.KNOWN_HAZARD);
        if (incidentId != null) {
            hazards.addAll(hazardEventRepository.findByIncidentIdAndStatusOrderByReportedAtDesc(
                    incidentId, HazardStatus.BLOCKED));
        }
        for (HazardEvent hazard : hazards) {
            if (hazard.getNode() != null) {
                blockedNodes.add(hazard.getNode().getId());
            }
            if (hazard.getEdge() != null) {
                blockedEdges.add(hazard.getEdge().getId());
            }
        }
        return new RouteContext(requirements, fire, stepFreeStairsAllowed, blockedNodes, blockedEdges);
    }

    /**
     * Removes every unsafe or unsuitable candidate before Dijkstra runs.
     * Returned adjacency is immutable; LIFT edges are excluded unconditionally.
     */
    public Map<Long, List<NavigationEdge>> eligibleAdjacency(NavigationGraph graph, RouteContext context) {
        Map<Long, List<NavigationEdge>> result = new LinkedHashMap<>();
        for (NavigationNode node : graph.nodes().values()) {
            if (nodeEligible(node, context)) {
                result.put(node.getId(), List.of());
            }
        }
        for (List<NavigationEdge> edges : graph.adjacency().values()) {
            for (NavigationEdge edge : edges) {
                if (!result.containsKey(edge.getFromNode().getId()) || !result.containsKey(edge.getToNode().getId())) {
                    continue;
                }
                if (!edgeEligible(edge, context)) {
                    continue;
                }
                append(result, edge.getFromNode().getId(), edge);
                if (edge.isBidirectional()) {
                    append(result, edge.getToNode().getId(), edge);
                }
            }
        }
        result.replaceAll((key, value) -> List.copyOf(value));
        return Map.copyOf(result);
    }

    private boolean nodeEligible(NavigationNode node, RouteContext context) {
        return node.isTraversable()
                && node.getVerificationStatus() == VerificationStatus.VERIFIED
                && node.getApprovalStatus() == ApprovalStatus.APPROVED
                && node.getHazardStatus() == HazardStatus.CLEAR
                && !context.blockedNodeIds().contains(node.getId());
    }

    private boolean edgeEligible(NavigationEdge edge, RouteContext context) {
        if (edge.getConnectionType() == ConnectionType.LIFT || edge.isOrdinaryLift()) {
            return false;
        }
        if (edge.getDistanceMeters() == null || edge.getDistanceMeters() <= 0) {
            return false;
        }
        if (edge.getVerificationStatus() != VerificationStatus.VERIFIED
                || edge.getApprovalStatus() != ApprovalStatus.APPROVED
                || edge.getHazardStatus() != HazardStatus.CLEAR
                || context.blockedEdgeIds().contains(edge.getId())) {
            return false;
        }
        if (context.hasWheelchairRequirement() && !edge.isWheelchairAccessible()) {
            return false;
        }
        if (context.hasMobilityRequirement() && !edge.isStepFree()) {
            return false;
        }
        if (edge.getConnectionType() == ConnectionType.STAIRCASE && context.hasMobilityRequirement()
                && !(edge.isStepFree() && context.stepFreeStairsAllowed())) {
            return false;
        }
        return true;
    }

    private void append(Map<Long, List<NavigationEdge>> adjacency, Long nodeId, NavigationEdge edge) {
        List<NavigationEdge> current = new java.util.ArrayList<>(adjacency.getOrDefault(nodeId, List.of()));
        current.add(edge);
        current.sort(java.util.Comparator
                .comparingLong((NavigationEdge e) -> e.getId() == null ? Long.MAX_VALUE : e.getId())
                .thenComparingLong(e -> e.getFromNode().getId().equals(nodeId)
                        ? e.getToNode().getId() : e.getFromNode().getId()));
        adjacency.put(nodeId, List.copyOf(current));
    }
}
