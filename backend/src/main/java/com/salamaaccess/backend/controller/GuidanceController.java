package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.GuidanceRecalculateRequest;
import com.salamaaccess.backend.dto.request.GuidanceSosRequest;
import com.salamaaccess.backend.dto.response.GuidanceAuditResponse;
import com.salamaaccess.backend.dto.response.GuidanceSessionResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.GuidanceOrchestrator;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Guidance", description = "Deterministic evacuation sessions, route versions, and audits")
public class GuidanceController {

    private final GuidanceOrchestrator orchestrator;

    public GuidanceController(GuidanceOrchestrator orchestrator) {
        this.orchestrator = orchestrator;
    }

    @GetMapping("/guidance/sessions/{id}")
    @Operation(summary = "Read own guidance session; administrators and responders may read any")
    public GuidanceSessionResponse get(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                       @PathVariable Long id) {
        return orchestrator.get(principal, id);
    }

    @GetMapping("/emergencies/{id}/guidance-sessions")
    @Operation(summary = "List guidance sessions for an incident (authorized participants only)")
    public List<GuidanceSessionResponse> forIncident(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                     @PathVariable Long id) {
        return orchestrator.sessionsForIncident(principal, id);
    }

    @GetMapping("/responder/guidance-sessions")
    @Operation(summary = "Responder guidance queue")
    public List<GuidanceSessionResponse> responderQueue() {
        return orchestrator.responderQueue();
    }

    @PostMapping("/guidance/sessions/{id}/recalculate")
    @PreAuthorize("hasAnyRole('ADMIN','RESPONDER')")
    @Operation(summary = "Recalculate guidance after a hazard or operational update")
    public GuidanceSessionResponse recalculate(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                               @PathVariable Long id,
                                               @Valid @RequestBody(required = false) GuidanceRecalculateRequest request) {
        return orchestrator.recalculate(principal, id, request == null ? null : request.reason());
    }

    @PostMapping("/guidance/sessions/{id}/sos")
    @Operation(summary = "Manual SOS escalation with explicit provenance")
    public GuidanceSessionResponse sos(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                       @PathVariable Long id,
                                       @Valid @RequestBody(required = false) GuidanceSosRequest request) {
        return orchestrator.sos(principal, id, request == null
                ? new GuidanceSosRequest(null, null, null) : request);
    }

    @GetMapping("/guidance/sessions/{id}/audit")
    @Operation(summary = "Read the append-only decision history for a session")
    public List<GuidanceAuditResponse> audit(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                             @PathVariable Long id) {
        return orchestrator.audit(principal, id);
    }
}
