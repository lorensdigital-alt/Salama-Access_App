package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.AssistanceNotesUpdateRequest;
import com.salamaaccess.backend.dto.request.AssistanceRequestCreateRequest;
import com.salamaaccess.backend.dto.request.AssistanceStatusUpdateRequest;
import com.salamaaccess.backend.dto.response.AssistanceRequestResponse;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.AssistanceRequestService;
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
@RequestMapping("/api/v1")
@Tag(name = "Assistance Requests", description = "Assistance requests and responder workflow")
public class AssistanceRequestController {

    private final AssistanceRequestService assistanceRequestService;

    public AssistanceRequestController(AssistanceRequestService assistanceRequestService) {
        this.assistanceRequestService = assistanceRequestService;
    }

    @PostMapping("/emergencies/{incidentId}/assistance-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an assistance request for an active emergency")
    public AssistanceRequestResponse create(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                            @PathVariable Long incidentId,
                                            @Valid @RequestBody AssistanceRequestCreateRequest request) {
        return assistanceRequestService.create(principal, incidentId, request);
    }

    @GetMapping("/assistance-requests/me")
    @Operation(summary = "List the current user's assistance requests")
    public List<AssistanceRequestResponse> mine(@AuthenticationPrincipal SalamaAccessUserDetails principal) {
        return assistanceRequestService.listMine(principal);
    }

    @GetMapping("/assistance-requests/pending")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "List pending assistance requests (administrators and responders only)")
    public List<AssistanceRequestResponse> pending() {
        return assistanceRequestService.listPending();
    }

    @GetMapping("/assistance-requests")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "List all assistance requests, optionally filtered by status (administrators and responders only)")
    public List<AssistanceRequestResponse> all(@RequestParam(required = false) AssistanceStatus status) {
        return assistanceRequestService.listAll(status);
    }

    @GetMapping("/assistance-requests/{id}")
    @Operation(summary = "View an assistance request; individuals may only view their own")
    public AssistanceRequestResponse get(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                         @PathVariable Long id) {
        return assistanceRequestService.get(principal, id);
    }

    @PatchMapping("/assistance-requests/{id}/acknowledge")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Acknowledge a pending assistance request (administrators and responders only)")
    public AssistanceRequestResponse acknowledge(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                 @PathVariable Long id) {
        return assistanceRequestService.acknowledge(principal, id);
    }

    @PatchMapping("/assistance-requests/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Update assistance request status (administrators and responders only)")
    public AssistanceRequestResponse updateStatus(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                  @PathVariable Long id,
                                                  @Valid @RequestBody AssistanceStatusUpdateRequest request) {
        return assistanceRequestService.updateStatus(principal, id, request);
    }

    @PatchMapping("/assistance-requests/{id}/notes")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Record responder notes on an assistance request (administrators and responders only)")
    public AssistanceRequestResponse addNotes(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                              @PathVariable Long id,
                                              @Valid @RequestBody AssistanceNotesUpdateRequest request) {
        return assistanceRequestService.addNotes(principal, id, request);
    }
}
