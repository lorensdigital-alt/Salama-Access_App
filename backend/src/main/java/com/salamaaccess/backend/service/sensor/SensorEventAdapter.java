package com.salamaaccess.backend.service.sensor;

import com.salamaaccess.backend.dto.request.SensorEventRequest;
import com.salamaaccess.backend.enums.SensorSource;

/** Validation and simulation labelling for one inbound sensor source family. */
public interface SensorEventAdapter {

    boolean supports(SensorSource source);

    Validation validate(SensorEventRequest request);

    record Validation(boolean valid, boolean simulated, String notes) {
        public static Validation valid(boolean simulated, String notes) {
            return new Validation(true, simulated, notes);
        }

        public static Validation invalid(String notes) {
            return new Validation(false, false, notes);
        }
    }
}
