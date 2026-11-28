package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.SensorEventStatus;
import com.salamaaccess.backend.enums.SensorSource;
import com.salamaaccess.backend.enums.SeverityLevel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Inbound event record. Simulated events are explicitly labelled as such. */
@Entity
@Table(name = "sensor_events", indexes = {
        @Index(name = "idx_sensor_incident", columnList = "incident_id"),
        @Index(name = "idx_sensor_building", columnList = "building_id, status"),
        @Index(name = "idx_sensor_floor", columnList = "floor_id"),
        @Index(name = "idx_sensor_status", columnList = "status")
})
public class SensorEvent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "building_id")
    private Building building;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_id")
    private Floor floor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    private EmergencyIncident incident;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "received_by_id")
    private User receivedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "node_id")
    private NavigationNode node;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 32)
    private SensorSource source;

    @NotBlank
    @Size(max = 100)
    @Column(name = "event_type", nullable = false, length = 100)
    private String eventType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private SensorEventStatus status = SensorEventStatus.RECEIVED;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private SeverityLevel severity;

    @Size(max = 1000)
    @Column(name = "validation_notes", length = 1000)
    private String validationNotes;

    @Size(max = 4000)
    @Column(name = "payload_json", length = 4000)
    private String payloadJson;

    @Column(nullable = false)
    private boolean simulated;

    @Column(name = "event_time", nullable = false)
    private Instant eventTime;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;

    public Building getBuilding() {
        return building;
    }

    public void setBuilding(Building building) {
        this.building = building;
    }

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public EmergencyIncident getIncident() {
        return incident;
    }

    public void setIncident(EmergencyIncident incident) {
        this.incident = incident;
    }

    public User getReceivedBy() {
        return receivedBy;
    }

    public void setReceivedBy(User receivedBy) {
        this.receivedBy = receivedBy;
    }

    public NavigationNode getNode() {
        return node;
    }

    public void setNode(NavigationNode node) {
        this.node = node;
    }

    public SensorSource getSource() {
        return source;
    }

    public void setSource(SensorSource source) {
        this.source = source;
    }

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
    }

    public SensorEventStatus getStatus() {
        return status;
    }

    public void setStatus(SensorEventStatus status) {
        this.status = status;
    }

    public SeverityLevel getSeverity() {
        return severity;
    }

    public void setSeverity(SeverityLevel severity) {
        this.severity = severity;
    }

    public String getValidationNotes() {
        return validationNotes;
    }

    public void setValidationNotes(String validationNotes) {
        this.validationNotes = validationNotes;
    }

    public String getPayloadJson() {
        return payloadJson;
    }

    public void setPayloadJson(String payloadJson) {
        this.payloadJson = payloadJson;
    }

    public boolean isSimulated() {
        return simulated;
    }

    public void setSimulated(boolean simulated) {
        this.simulated = simulated;
    }

    public Instant getEventTime() {
        return eventTime;
    }

    public void setEventTime(Instant eventTime) {
        this.eventTime = eventTime;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    public void setReceivedAt(Instant receivedAt) {
        this.receivedAt = receivedAt;
    }
}
