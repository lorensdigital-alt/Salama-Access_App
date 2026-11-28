package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.UpdateType;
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

@Entity
@Table(name = "incident_updates", indexes = {
        @Index(name = "idx_updates_incident_created", columnList = "incident_id, created_at")
})
public class IncidentUpdate extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private EmergencyIncident incident;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "update_type", nullable = false, length = 32)
    private UpdateType updateType;

    @NotBlank
    @Size(max = 4000)
    @Column(nullable = false, length = 4000)
    private String message;

    public EmergencyIncident getIncident() {
        return incident;
    }

    public void setIncident(EmergencyIncident incident) {
        this.incident = incident;
    }

    public User getAuthor() {
        return author;
    }

    public void setAuthor(User author) {
        this.author = author;
    }

    public UpdateType getUpdateType() {
        return updateType;
    }

    public void setUpdateType(UpdateType updateType) {
        this.updateType = updateType;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
