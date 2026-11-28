package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.config.AiProperties;
import com.salamaaccess.backend.dto.response.AccessibleInstructionsResponse;
import com.salamaaccess.backend.dto.response.AiStatusResponse;
import com.salamaaccess.backend.service.AiInstructionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/accessible-instructions")
@Tag(name = "Accessible instructions", description = "AI-assisted formats derived only from approved building instructions")
public class AccessibleInstructionsController {

    private final AiInstructionService aiInstructionService;
    private final AiProperties aiProperties;

    public AccessibleInstructionsController(AiInstructionService aiInstructionService, AiProperties aiProperties) {
        this.aiInstructionService = aiInstructionService;
        this.aiProperties = aiProperties;
    }

    @PostMapping("/buildings/{buildingId}")
    @Operation(summary = "Transform an approved building instruction into accessible formats (authenticated users)")
    public AccessibleInstructionsResponse transform(@PathVariable Long buildingId) {
        return aiInstructionService.transform(buildingId);
    }

    @GetMapping("/status")
    @Operation(summary = "Report AI capability without exposing credentials")
    public AiStatusResponse status() {
        boolean configured = aiProperties.hasCredentials();
        return new AiStatusResponse(
                configured,
                configured ? "llm-validated-with-deterministic-fallback" : "deterministic-fallback",
                configured ? aiProperties.model() : null,
                "Credentials are server-side only. Generated content is labelled and falls back to "
                        + "deterministic formatting if the provider is unavailable or uncertain."
        );
    }
}
