package com.salamaaccess.backend.service.sensor;

import com.salamaaccess.backend.dto.request.SensorEventRequest;
import com.salamaaccess.backend.enums.SensorSource;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * The only adapter enabled in this increment. IoT sources are explicitly rejected because no
 * hardware integration exists; accepted events are always labelled as simulated or human-reported.
 */
@Component
public class SimulatedSensorEventAdapter implements SensorEventAdapter {

    private static final Set<SensorSource> SUPPORTED = Set.of(
            SensorSource.SIMULATED_FIRE_ALARM,
            SensorSource.SIMULATED_SENSOR,
            SensorSource.USER_REPORT,
            SensorSource.SECURITY_REPORT);

    @Override
    public boolean supports(SensorSource source) {
        return source != null && SUPPORTED.contains(source);
    }

    @Override
    public Validation validate(SensorEventRequest request) {
        if (!supports(request.source())) {
            return Validation.invalid("Only simulated or human-reported sources are accepted in this increment");
        }
        if (request.eventType() == null || request.eventType().isBlank()) {
            return Validation.invalid("An event type is required");
        }
        if (request.buildingId() == null) {
            return Validation.invalid("A building is required");
        }
        if (request.eventTime() != null && request.eventTime().isAfter(java.time.Instant.now().plusSeconds(60))) {
            return Validation.invalid("The event time cannot be in the future");
        }
        boolean simulated = request.source() == SensorSource.SIMULATED_FIRE_ALARM
                || request.source() == SensorSource.SIMULATED_SENSOR;
        String payload = request.payloadJson();
        if (payload != null && !payload.isBlank()
                && !(payload.trim().startsWith("{") || payload.trim().startsWith("["))) {
            return Validation.invalid("payloadJson must be a JSON object or array");
        }
        return Validation.valid(simulated, simulated
                ? "SIMULATED event; no real hardware detection is implied."
                : "Human report; not a sensor detection.");
    }
}
