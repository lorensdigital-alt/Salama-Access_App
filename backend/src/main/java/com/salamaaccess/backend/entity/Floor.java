package com.salamaaccess.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "floors", uniqueConstraints = {
        @UniqueConstraint(name = "uk_floor_building_number", columnNames = {"building_id", "floor_number"})
})
public class Floor extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "building_id", nullable = false)
    private Building building;

    @NotNull
    @Min(-20)
    @Max(200)
    @Column(name = "floor_number", nullable = false)
    private Integer floorNumber;

    @NotBlank
    @Size(max = 80)
    @Column(nullable = false, length = 80)
    private String label;

    @NotNull
    @PositiveOrZero
    @Column(name = "accessible_exit_count", nullable = false)
    private Integer accessibleExitCount = 0;

    @Size(max = 1000)
    @Column(length = 1000)
    private String notes;

    /**
     * Reference to the approved floor plan, for example a document URL or storage key.
     * SalamaAccess stores the reference; it does not parse or generate routes from it.
     */
    @Size(max = 500)
    @Column(name = "floor_plan_reference", length = 500)
    private String floorPlanReference;

    public Building getBuilding() {
        return building;
    }

    public void setBuilding(Building building) {
        this.building = building;
    }

    public Integer getFloorNumber() {
        return floorNumber;
    }

    public void setFloorNumber(Integer floorNumber) {
        this.floorNumber = floorNumber;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public Integer getAccessibleExitCount() {
        return accessibleExitCount;
    }

    public void setAccessibleExitCount(Integer accessibleExitCount) {
        this.accessibleExitCount = accessibleExitCount;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getFloorPlanReference() {
        return floorPlanReference;
    }

    public void setFloorPlanReference(String floorPlanReference) {
        this.floorPlanReference = floorPlanReference;
    }
}
