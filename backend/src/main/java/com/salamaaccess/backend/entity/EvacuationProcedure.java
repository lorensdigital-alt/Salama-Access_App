package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.ProcedureStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Administrator-approved, structured procedure used by the decision engine. */
@Entity
@Table(name = "evacuation_procedures",
        uniqueConstraints = @UniqueConstraint(name = "uk_procedure_building_type_version",
                columnNames = {"building_id", "incident_type", "version"}),
        indexes = {
                @Index(name = "idx_procedure_building", columnList = "building_id"),
                @Index(name = "idx_procedure_status", columnList = "status")
        })
public class EvacuationProcedure extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "building_id", nullable = false)
    private Building building;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_id")
    private User approvedBy;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "incident_type", nullable = false, length = 32)
    private IncidentType incidentType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private ProcedureStatus status = ProcedureStatus.DRAFT;

    @Column(nullable = false)
    private int version = 1;

    @Column(name = "evacuation_allowed", nullable = false)
    private boolean evacuationAllowed = true;

    @NotBlank
    @Size(max = 4000)
    @Lob
    @Column(name = "approved_instructions", nullable = false)
    private String approvedInstructions;

    @Size(max = 4000)
    @Lob
    @Column(name = "accessible_route_policy")
    private String accessibleRoutePolicy;

    @Size(max = 4000)
    @Lob
    @Column(name = "assisted_evacuation_procedure")
    private String assistedEvacuationProcedure;

    @Size(max = 4000)
    @Lob
    @Column(name = "refuge_procedure")
    private String refugeProcedure;

    @Size(max = 4000)
    @Lob
    @Column(name = "shelter_procedure")
    private String shelterProcedure;

    @Size(max = 4000)
    @Lob
    @Column(name = "prohibited_actions")
    private String prohibitedActions;

    @Size(max = 500)
    @Column(name = "source_reference", length = 500)
    private String sourceReference;

    @Size(max = 64)
    @Column(name = "content_sha256", length = 64)
    private String contentSha256;

    @Column(name = "approved_at")
    private Instant approvedAt;

    public Building getBuilding() {
        return building;
    }

    public void setBuilding(Building building) {
        this.building = building;
    }

    public User getApprovedBy() {
        return approvedBy;
    }

    public void setApprovedBy(User approvedBy) {
        this.approvedBy = approvedBy;
    }

    public IncidentType getIncidentType() {
        return incidentType;
    }

    public void setIncidentType(IncidentType incidentType) {
        this.incidentType = incidentType;
    }

    public ProcedureStatus getStatus() {
        return status;
    }

    public void setStatus(ProcedureStatus status) {
        this.status = status;
    }

    public int getVersion() {
        return version;
    }

    public void setVersion(int version) {
        this.version = version;
    }

    public boolean isEvacuationAllowed() {
        return evacuationAllowed;
    }

    public void setEvacuationAllowed(boolean evacuationAllowed) {
        this.evacuationAllowed = evacuationAllowed;
    }

    public String getApprovedInstructions() {
        return approvedInstructions;
    }

    public void setApprovedInstructions(String approvedInstructions) {
        this.approvedInstructions = approvedInstructions;
    }

    public String getAccessibleRoutePolicy() {
        return accessibleRoutePolicy;
    }

    public void setAccessibleRoutePolicy(String accessibleRoutePolicy) {
        this.accessibleRoutePolicy = accessibleRoutePolicy;
    }

    public String getAssistedEvacuationProcedure() {
        return assistedEvacuationProcedure;
    }

    public void setAssistedEvacuationProcedure(String assistedEvacuationProcedure) {
        this.assistedEvacuationProcedure = assistedEvacuationProcedure;
    }

    public String getRefugeProcedure() {
        return refugeProcedure;
    }

    public void setRefugeProcedure(String refugeProcedure) {
        this.refugeProcedure = refugeProcedure;
    }

    public String getShelterProcedure() {
        return shelterProcedure;
    }

    public void setShelterProcedure(String shelterProcedure) {
        this.shelterProcedure = shelterProcedure;
    }

    public String getProhibitedActions() {
        return prohibitedActions;
    }

    public void setProhibitedActions(String prohibitedActions) {
        this.prohibitedActions = prohibitedActions;
    }

    public String getSourceReference() {
        return sourceReference;
    }

    public void setSourceReference(String sourceReference) {
        this.sourceReference = sourceReference;
    }

    public String getContentSha256() {
        return contentSha256;
    }

    public void setContentSha256(String contentSha256) {
        this.contentSha256 = contentSha256;
    }

    public Instant getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(Instant approvedAt) {
        this.approvedAt = approvedAt;
    }
}
