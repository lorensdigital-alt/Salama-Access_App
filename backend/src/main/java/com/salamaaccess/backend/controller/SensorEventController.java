package com.salamaaccess.backend.controller;

import com.salamaaccess.backend.dto.request.HazardRequest;
import com.salamaaccess.backend.dto.request.SensorEventRequest;
import com.salamaaccess.backend.dto.request.SimulatedFireRequest;
import com.salamaaccess.backend.dto.response.HazardEventResponse;
import com.salamaaccess.backend.dto.response.SensorEventResponse;
import com.salamaaccess.backend.dto.response.SimulatedActivationResponse;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.HazardEventService;
import com.salamaaccess.backend.service.SensorEventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Sensors and hazards", description = "Labelled simulation intake and simulated hazard injection")
public class SensorEventController {

    private final SensorEventService sensorEventService;
    private final HazardEventService hazardEventService;

    public SensorEventController(SensorEventService sensorEventService, HazardEventService hazardEventService) {
        this.sensorEventService = sensorEventService;
        this.hazardEventService = hazardEventService;
    }

    @PostMapping("/emergencies/simulated-fire")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Activate a clearly labelled simulated fire alarm")
    public SimulatedActivationResponse simulatedFire(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                                     @Valid @RequestBody SimulatedFireRequest request) {
        return sensorEventService.simulatedFire(principal, request);
    }

    @PostMapping("/sensor-events")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Intake a simulated or human-reported event with explicit source labelling")
    public SensorEventResponse receive(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                       @Valid @RequestBody SensorEventRequest request) {
        return sensorEventService.receive(principal, request);
    }

    @GetMapping("/emergencies/{id}/sensor-events")
    @Operation(summary = "List events correlated to an incident")
    public List<SensorEventResponse> forIncident(@PathVariable Long id) {
        return sensorEventService.forIncident(id);
    }

    @PostMapping("/admin/hazards")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Inject a simulated hazard on a mapped node or edge")
    public HazardEventResponse createHazard(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                            @Valid @RequestBody HazardRequest request) {
        return hazardEventService.create(principal, request);
    }

    @PostMapping("/admin/hazards/{id}/clear")
    @Operation(summary = "Clear a hazard without automatically re-routing users")
    public HazardEventResponse clearHazard(@AuthenticationPrincipal SalamaAccessUserDetails principal,
                                           @PathVariable Long id) {
        return hazardEventService.clear(principal, id);
    }

    @GetMapping("/admin/hazards")
    @Operation(summary = "List all hazard events for audit")
    public List<HazardEventResponse> hazards() {
        return hazardEventService.list();
    }
}
