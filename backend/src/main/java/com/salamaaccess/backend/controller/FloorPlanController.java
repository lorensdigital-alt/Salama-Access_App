package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.FloorPlanApprovalRequest;
import com.salamaaccess.backend.dto.request.FloorPlanUploadRequest;
import com.salamaaccess.backend.dto.request.FloorPlanVerificationRequest;
import com.salamaaccess.backend.dto.response.FloorPlanResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.FloorPlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Floor plans", description = "Upload, verify, approve and stream floor-plan versions")
public class FloorPlanController {

    private final FloorPlanService floorPlanService;

    public FloorPlanController(FloorPlanService floorPlanService) {
        this.floorPlanService = floorPlanService;
    }

    @PostMapping(value = "/admin/floor-plans", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Upload a PDF, PNG or JPG floor plan as an untrusted draft")
    public FloorPlanResponse upload(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                    @Valid @ModelAttribute FloorPlanUploadRequest request) {
        return floorPlanService.upload(principal, request);
    }

    @GetMapping("/floor-plans/{id}")
    @Operation(summary = "Read floor-plan metadata")
    public FloorPlanResponse get(@PathVariable Long id) {
        return floorPlanService.get(id);
    }

    @GetMapping("/floor-plans/{id}/file")
    @Operation(summary = "Stream a stored floor-plan file through an authenticated endpoint")
    public ResponseEntity<InputStreamResource> file(@PathVariable Long id) {
        FloorPlanService.FloorPlanStream stream = floorPlanService.stream(id);
        String safeName = stream.filename().replaceAll("[\\r\\n\"]", "_");
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(stream.contentType()))
                .contentLength(stream.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + safeName + "\"")
                .body(new InputStreamResource(stream.input()));
    }

    @GetMapping("/floors/{floorId}/floor-plans")
    @Operation(summary = "List all versions of a floor plan")
    public List<FloorPlanResponse> forFloor(@PathVariable Long floorId) {
        return floorPlanService.listForFloor(floorId);
    }

    @PostMapping("/admin/floor-plans/{id}/verify")
    @Operation(summary = "Record the administrator verification checklist")
    public FloorPlanResponse verify(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                    @PathVariable Long id,
                                    @Valid @RequestBody FloorPlanVerificationRequest request) {
        return floorPlanService.verify(principal, id, request);
    }

    @PostMapping("/admin/floor-plans/{id}/approve")
    @Operation(summary = "Explicitly approve a verified plan version and graph hash")
    public FloorPlanResponse approve(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                     @PathVariable Long id,
                                     @Valid @RequestBody FloorPlanApprovalRequest request) {
        return floorPlanService.approve(principal, id, request);
    }
}
