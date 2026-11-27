package com.safepath.backend.dto.response;

import com.safepath.backend.enums.ActivationSource;

import java.util.List;

/** A simulated activation must always be visibly labelled as a simulation. */
public record SimulatedActivationResponse(
        EmergencyIncidentResponse incident,
        ActivationSource activationSource,
        String simulationLabel,
        SensorEventResponse sensorEvent,
        List<GuidanceSessionResponse> guidanceSessions
) {
}
