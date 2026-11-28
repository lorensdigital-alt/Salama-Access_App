package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.NavigationEdgeRequest;
import com.salamaaccess.backend.dto.request.NavigationNodeRequest;
import com.salamaaccess.backend.dto.response.NavigationEdgeResponse;
import com.salamaaccess.backend.dto.response.NavigationGraphResponse;
import com.salamaaccess.backend.dto.response.NavigationNodeResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.FloorPlanService;
import com.salamaaccess.backend.service.NavigationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Navigation graph", description = "Draft graph editing and approved-only operational reads")
public class NavigationController {

    private final FloorPlanService floorPlanService;
    private final NavigationService navigationService;

    public NavigationController(FloorPlanService floorPlanService, NavigationService navigationService) {
        this.floorPlanService = floorPlanService;
        this.navigationService = navigationService;
    }

    @PostMapping("/admin/floor-plans/{id}/nodes")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create or place a navigation node on a draft plan")
    public NavigationNodeResponse createNode(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id,
                                             @Valid @RequestBody NavigationNodeRequest request) {
        return floorPlanService.createNode(principal, id, request);
    }

    @PutMapping("/admin/nodes/{id}")
    @Operation(summary = "Update a node on a draft plan")
    public NavigationNodeResponse updateNode(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id,
                                             @Valid @RequestBody NavigationNodeRequest request) {
        return floorPlanService.updateNode(principal, id, request);
    }

    @DeleteMapping("/admin/nodes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a node and its draft edges")
    public void deleteNode(@AuthenticationPrincipal SalamaAccessUserDetails principal, @PathVariable Long id) {
        floorPlanService.deleteNode(principal, id);
    }

    @PostMapping("/admin/floor-plans/{id}/edges")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Connect two nodes on a draft plan")
    public NavigationEdgeResponse createEdge(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id,
                                             @Valid @RequestBody NavigationEdgeRequest request) {
        return floorPlanService.createEdge(principal, id, request);
    }

    @PutMapping("/admin/edges/{id}")
    @Operation(summary = "Update edge distance, accessibility, verification, hazard, and approval")
    public NavigationEdgeResponse updateEdge(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id,
                                             @Valid @RequestBody NavigationEdgeRequest request) {
        return floorPlanService.updateEdge(principal, id, request);
    }

    @DeleteMapping("/admin/edges/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove an edge from a draft plan")
    public void deleteEdge(@AuthenticationPrincipal SalamaAccessUserDetails principal, @PathVariable Long id) {
        floorPlanService.deleteEdge(principal, id);
    }

    @GetMapping("/floors/{floorId}/navigation-graph")
    @Operation(summary = "Read a draft graph (admin) or the approved operational graph")
    public NavigationGraphResponse graph(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                         @PathVariable Long floorId) {
        return navigationService.forFloor(principal, floorId);
    }
}
