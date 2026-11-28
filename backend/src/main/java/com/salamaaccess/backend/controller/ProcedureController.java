package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.ProcedureRequest;
import com.salamaaccess.backend.dto.response.ProcedureResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.EvacuationProcedureService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Evacuation procedures", description = "Administrator-approved structured procedures")
public class ProcedureController {

    private final EvacuationProcedureService procedureService;

    public ProcedureController(EvacuationProcedureService procedureService) {
        this.procedureService = procedureService;
    }

    @GetMapping("/buildings/{buildingId}/procedures")
    @Operation(summary = "List procedure versions for a building")
    public List<ProcedureResponse> list(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                        @PathVariable Long buildingId) {
        return procedureService.list(principal, buildingId);
    }

    @PostMapping("/buildings/{buildingId}/procedures")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a draft procedure version")
    public ProcedureResponse create(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                    @PathVariable Long buildingId,
                                    @Valid @RequestBody ProcedureRequest request) {
        return procedureService.create(principal, buildingId, request);
    }

    @PutMapping("/buildings/{buildingId}/procedures")
    @Operation(summary = "Update a draft procedure version identified by procedureId")
    public ProcedureResponse update(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                    @PathVariable Long buildingId,
                                    @RequestParam Long procedureId,
                                    @Valid @RequestBody ProcedureRequest request) {
        return procedureService.update(principal, buildingId, procedureId, request);
    }

    @PostMapping("/procedures/{id}/approve")
    @Operation(summary = "Approve a structured procedure for operational guidance")
    public ProcedureResponse approve(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                     @PathVariable Long id) {
        return procedureService.approve(principal, id);
    }
}
