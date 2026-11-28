package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.AccessibilityRequirement;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "accessibility_profiles")
public class AccessibilityProfile extends BaseEntity {

    @NotNull
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Size(max = 2000)
    @Column(name = "mobility_notes", length = 2000)
    private String mobilityNotes;

    @Size(max = 2000)
    @Column(name = "communication_notes", length = 2000)
    private String communicationNotes;

    @Size(max = 40)
    @Column(name = "preferred_language", length = 40)
    private String preferredLanguage;

    @Size(max = 150)
    @Column(name = "emergency_contact_name", length = 150)
    private String emergencyContactName;

    @Size(max = 32)
    @Column(name = "emergency_contact_phone", length = 32)
    private String emergencyContactPhone;

    @Column(name = "requires_designated_assistant", nullable = false)
    private boolean requiresDesignatedAssistant;

    @NotNull
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "accessibility_requirements",
            joinColumns = @JoinColumn(name = "profile_id"),
            uniqueConstraints = @UniqueConstraint(
                    name = "uk_access_req_profile_requirement",
                    columnNames = {"profile_id", "requirement"}
            ),
            indexes = @Index(name = "idx_access_req_requirement", columnList = "requirement")
    )
    @Enumerated(EnumType.STRING)
    @Column(name = "requirement", nullable = false, length = 40)
    private Set<AccessibilityRequirement> requirements = new LinkedHashSet<>();

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getMobilityNotes() {
        return mobilityNotes;
    }

    public void setMobilityNotes(String mobilityNotes) {
        this.mobilityNotes = mobilityNotes;
    }

    public String getCommunicationNotes() {
        return communicationNotes;
    }

    public void setCommunicationNotes(String communicationNotes) {
        this.communicationNotes = communicationNotes;
    }

    public String getPreferredLanguage() {
        return preferredLanguage;
    }

    public void setPreferredLanguage(String preferredLanguage) {
        this.preferredLanguage = preferredLanguage;
    }

    public String getEmergencyContactName() {
        return emergencyContactName;
    }

    public void setEmergencyContactName(String emergencyContactName) {
        this.emergencyContactName = emergencyContactName;
    }

    public String getEmergencyContactPhone() {
        return emergencyContactPhone;
    }

    public void setEmergencyContactPhone(String emergencyContactPhone) {
        this.emergencyContactPhone = emergencyContactPhone;
    }

    public boolean isRequiresDesignatedAssistant() {
        return requiresDesignatedAssistant;
    }

    public void setRequiresDesignatedAssistant(boolean requiresDesignatedAssistant) {
        this.requiresDesignatedAssistant = requiresDesignatedAssistant;
    }

    public Set<AccessibilityRequirement> getRequirements() {
        return requirements;
    }

    public void setRequirements(Set<AccessibilityRequirement> requirements) {
        this.requirements = requirements;
    }
}
