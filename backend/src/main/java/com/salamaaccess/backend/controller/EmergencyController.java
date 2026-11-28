package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.EmergencyActivationRequest;
import com.salamaaccess.backend.dto.request.IncidentUpdateRequest;
import com.salamaaccess.backend.dto.response.EmergencyIncidentDetailResponse;
import com.salamaaccess.backend.dto.response.EmergencyIncidentResponse;
import com.salamaaccess.backend.dto.response.EmergencyIncidentSummaryResponse;
import com.salamaaccess.backend.dto.response.IncidentUpdateResponse;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.EmergencyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/emergencies")
@Tag(name = "Emergencies", description = "Emergency activation, lifecycle, and incident updates")
public class EmergencyController {

    private final EmergencyService emergencyService;

    public EmergencyController(EmergencyService emergencyService) {
        this.emergencyService = emergencyService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Activate an emergency (administrators only)")
    public EmergencyIncidentResponse activate(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                              @Valid @RequestBody EmergencyActivationRequest request) {
        return emergencyService.activate(principal, request);
    }

    @GetMapping("/active")
    @Operation(summary = "List active emergencies")
    public List<EmergencyIncidentResponse> active() {
        return emergencyService.listActive();
    }

    @GetMapping
    @Operation(summary = "List emergency history, optionally filtered by status")
    public List<EmergencyIncidentResponse> history(@RequestParam(required = false) IncidentStatus status) {
        return emergencyService.listHistory(status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "View emergency details and its update timeline")
    public EmergencyIncidentDetailResponse detail(@PathVariable Long id) {
        return emergencyService.getDetail(id);
    }

    @GetMapping("/{id}/summary")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Read the authoritative incident summary (administrators and responders only)")
    public EmergencyIncidentSummaryResponse summary(@PathVariable Long id) {
        return emergencyService.getSummary(id);
    }

    @GetMapping("/{id}/updates")
    @Operation(summary = "List the update timeline for an emergency")
    public List<IncidentUpdateResponse> updates(@PathVariable Long id) {
        return emergencyService.getUpdates(id);
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Resolve an active emergency (administrators and responders only)")
    public EmergencyIncidentResponse resolve(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id) {
        return emergencyService.resolve(principal, id);
    }

    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Cancel an active emergency (administrators and responders only)")
    public EmergencyIncidentResponse cancel(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                            @PathVariable Long id) {
        return emergencyService.cancel(principal, id);
    }

    @PostMapping("/{id}/updates")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Record an incident update (administrators and responders only)")
    public IncidentUpdateResponse addUpdate(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                            @PathVariable Long id,
                                            @Valid @RequestBody IncidentUpdateRequest request) {
        return emergencyService.addUpdate(principal, id, request);
    }
}
