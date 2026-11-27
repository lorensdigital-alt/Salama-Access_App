package com.safepath.backend.repository;

import com.safepath.backend.entity.SensorEvent;
import com.safepath.backend.enums.SensorSource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface SensorEventRepository extends JpaRepository<SensorEvent, Long> {

    List<SensorEvent> findByIncidentIdOrderByReceivedAtDesc(Long incidentId);

    List<SensorEvent> findByBuildingIdOrderByReceivedAtDesc(Long buildingId);

    List<SensorEvent> findBySourceAndEventTypeAndPayloadJsonAndEventTimeBetween(
            SensorSource source, String eventType, String payloadJson, Instant from, Instant to);
}
