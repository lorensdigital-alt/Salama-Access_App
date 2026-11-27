package com.safepath.backend.service;

import com.safepath.backend.dto.response.FloorPlanResponse;
import com.safepath.backend.dto.response.NavigationEdgeResponse;
import com.safepath.backend.dto.response.NavigationGraphResponse;
import com.safepath.backend.dto.response.NavigationNodeResponse;
import com.safepath.backend.entity.Floor;
import com.safepath.backend.entity.FloorPlan;
import com.safepath.backend.entity.User;
import com.safepath.backend.enums.FloorPlanStatus;
import com.safepath.backend.enums.Role;
import com.safepath.backend.exception.ResourceNotFoundException;
import com.safepath.backend.repository.FloorPlanRepository;
import com.safepath.backend.repository.FloorRepository;
import com.safepath.backend.security.SafePathUserDetails;
import com.safepath.backend.service.navigation.NavigationGraph;
import com.safepath.backend.service.navigation.NavigationGraphService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Serves draft graphs to owning administrators and approved graphs to operational users. */
@Service
public class NavigationService {

    private final FloorRepository floorRepository;
    private final FloorPlanRepository planRepository;
    private final NavigationGraphService graphService;
    private final CurrentUserService currentUserService;
    private final BuildingAccessService accessService;

    public NavigationService(FloorRepository floorRepository,
                             FloorPlanRepository planRepository,
                             NavigationGraphService graphService,
                             CurrentUserService currentUserService,
                             BuildingAccessService accessService) {
        this.floorRepository = floorRepository;
        this.planRepository = planRepository;
        this.graphService = graphService;
        this.currentUserService = currentUserService;
        this.accessService = accessService;
    }

    @Transactional(readOnly = true)
    public NavigationGraphResponse forFloor(SafePathUserDetails principal, Long floorId) {
        Floor floor = floorRepository.findById(floorId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor", floorId));
        User actor = currentUserService.require(principal);
        FloorPlan plan;
        if (actor.getRole() == Role.ADMIN) {
            accessService.requireAdmin(actor, floor.getBuilding());
            plan = planRepository.findByFloorIdOrderByVersionDesc(floorId).stream()
                    .findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("Floor plan for floor", floorId));
        } else {
            plan = planRepository.findFirstByFloorIdAndStatusOrderByVersionDesc(
                            floorId, FloorPlanStatus.APPROVED)
                    .orElseThrow(() -> new ResourceNotFoundException("Approved floor plan for floor", floorId));
            if (!plan.isActive() || plan.getApprovedGraphSha256() == null) {
                throw new IllegalStateException("The approved floor plan is not active");
            }
        }
        return response(plan);
    }

    @Transactional(readOnly = true)
    public NavigationGraphResponse forPlan(Long planId) {
        return response(planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor plan", planId)));
    }

    private NavigationGraphResponse response(FloorPlan plan) {
        NavigationGraph graph = graphService.build(plan);
        return new NavigationGraphResponse(
                FloorPlanResponse.from(plan),
                graph.nodes().values().stream().map(NavigationNodeResponse::from).toList(),
                graph.edges().values().stream().map(NavigationEdgeResponse::from).toList(),
                graph.canonicalHash(),
                plan.getStatus() == FloorPlanStatus.APPROVED,
                EvacuationDecisionEngineNotice.TEXT);
    }

    private static final class EvacuationDecisionEngineNotice {
        private static final String TEXT =
                "Approved plans only. This graph supplements, never replaces, official evacuation procedures.";
    }
}
