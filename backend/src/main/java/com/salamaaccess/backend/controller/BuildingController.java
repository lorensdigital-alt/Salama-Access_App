package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.BuildingOccupantRequest;
import com.salamaaccess.backend.dto.request.BuildingRequest;
import com.salamaaccess.backend.dto.request.EvacuationPointRequest;
import com.salamaaccess.backend.dto.request.FloorRequest;
import com.salamaaccess.backend.dto.response.BuildingDetailResponse;
import com.salamaaccess.backend.dto.response.BuildingOccupantResponse;
import com.salamaaccess.backend.dto.response.BuildingResponse;
import com.salamaaccess.backend.dto.response.EvacuationPointResponse;
import com.salamaaccess.backend.dto.response.FloorResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.BuildingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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

import java.util.List;

@RestController
@RequestMapping("/api/v1/buildings")
@Tag(name = "Buildings", description = "Buildings, floors, evacuation points, and approved evacuation information")
public class BuildingController {

    private final BuildingService buildingService;

    public BuildingController(BuildingService buildingService) {
        this.buildingService = buildingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a building (administrators only)")
    public BuildingResponse create(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                   @Valid @RequestBody BuildingRequest request) {
        return buildingService.create(principal, request);
    }

    @GetMapping
    @Operation(summary = "List buildings")
    public List<BuildingResponse> list() {
        return buildingService.list();
    }

    @GetMapping("/{id}")
    @Operation(summary = "View building details with floors and evacuation points")
    public BuildingDetailResponse getDetail(@PathVariable Long id) {
        return buildingService.getDetail(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update a building (administrators only)")
    public BuildingResponse update(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                   @PathVariable Long id,
                                   @Valid @RequestBody BuildingRequest request) {
        return buildingService.update(principal, id, request);
    }

    @PostMapping("/{id}/floors")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Add a floor to a building (administrators only)")
    public FloorResponse addFloor(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                  @PathVariable Long id,
                                  @Valid @RequestBody FloorRequest request) {
        return buildingService.addFloor(principal, id, request);
    }

    @GetMapping("/{id}/floors")
    @Operation(summary = "List floors in a building")
    public List<FloorResponse> listFloors(@PathVariable Long id) {
        return buildingService.listFloors(id);
    }

    @PostMapping("/{id}/evacuation-points")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Add an evacuation point to a building (administrators only)")
    public EvacuationPointResponse addEvacuationPoint(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                      @PathVariable Long id,
                                                      @Valid @RequestBody EvacuationPointRequest request) {
        return buildingService.addEvacuationPoint(principal, id, request);
    }

    @GetMapping("/{id}/evacuation-points")
    @Operation(summary = "List evacuation points in a building")
    public List<EvacuationPointResponse> listEvacuationPoints(@PathVariable Long id) {
        return buildingService.listEvacuationPoints(id);
    }

    @PutMapping("/{id}/evacuation-points/{pointId}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update an evacuation point (administrators only)")
    public EvacuationPointResponse updateEvacuationPoint(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                         @PathVariable Long id,
                                                         @PathVariable Long pointId,
                                                         @Valid @RequestBody EvacuationPointRequest request) {
        return buildingService.updateEvacuationPoint(principal, id, pointId, request);
    }

    @DeleteMapping("/{id}/evacuation-points/{pointId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete an evacuation point (administrators only)")
    public void deleteEvacuationPoint(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                      @PathVariable Long id,
                                      @PathVariable Long pointId) {
        buildingService.deleteEvacuationPoint(principal, id, pointId);
    }

    @PostMapping("/{id}/occupants/me")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register the current user as an occupant of a building")
    public BuildingOccupantResponse registerOccupant(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                     @PathVariable Long id,
                                                     @Valid @RequestBody(required = false) BuildingOccupantRequest request) {
        return buildingService.registerOccupant(principal, id, request);
    }

    @DeleteMapping("/{id}/occupants/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove the current user's registration from a building")
    public void unregisterOccupant(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                   @PathVariable Long id) {
        buildingService.unregisterOccupant(principal, id);
    }

    @GetMapping("/{id}/occupants")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "List building occupants with accessibility needs (administrators and responders only)")
    public List<BuildingOccupantResponse> listOccupants(@PathVariable Long id) {
        return buildingService.listOccupants(id);
    }
}
