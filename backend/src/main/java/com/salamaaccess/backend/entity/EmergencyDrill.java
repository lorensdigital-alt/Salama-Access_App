package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.DrillStatus;
import com.salamaaccess.backend.enums.IncidentType;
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
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;

@Entity
@Table(name = "emergency_drills", indexes = {
        @Index(name = "idx_drills_building_status", columnList = "building_id, status"),
        @Index(name = "idx_drills_scheduled_start", columnList = "scheduled_start")
})
public class EmergencyDrill extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "building_id", nullable = false)
    private Building building;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organized_by_id", nullable = false)
    private User organizedBy;

    @NotBlank
    @Size(max = 200)
    @Column(nullable = false, length = 200)
    private String title;

    @Size(max = 2000)
    @Column(length = 2000)
    private String description;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "scenario_type", nullable = false, length = 32)
    private IncidentType scenarioType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private DrillStatus status = DrillStatus.SCHEDULED;

    @NotNull
    @Column(name = "scheduled_start", nullable = false)
    private Instant scheduledStart;

    @Column(name = "scheduled_end")
    private Instant scheduledEnd;

    @Column(name = "completed_at")
    private Instant completedAt;

    @PositiveOrZero
    @Column(name = "participant_target")
    private Integer participantTarget;

    @Size(max = 2000)
    @Column(length = 2000)
    private String notes;

    public Building getBuilding() {
        return building;
    }

    public void setBuilding(Building building) {
        this.building = building;
    }

    public User getOrganizedBy() {
        return organizedBy;
    }

    public void setOrganizedBy(User organizedBy) {
        this.organizedBy = organizedBy;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public IncidentType getScenarioType() {
        return scenarioType;
    }

    public void setScenarioType(IncidentType scenarioType) {
        this.scenarioType = scenarioType;
    }

    public DrillStatus getStatus() {
        return status;
    }

    public void setStatus(DrillStatus status) {
        this.status = status;
    }

    public Instant getScheduledStart() {
        return scheduledStart;
    }

    public void setScheduledStart(Instant scheduledStart) {
        this.scheduledStart = scheduledStart;
    }

    public Instant getScheduledEnd() {
        return scheduledEnd;
    }

    public void setScheduledEnd(Instant scheduledEnd) {
        this.scheduledEnd = scheduledEnd;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public Integer getParticipantTarget() {
        return participantTarget;
    }

    public void setParticipantTarget(Integer participantTarget) {
        this.participantTarget = participantTarget;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
