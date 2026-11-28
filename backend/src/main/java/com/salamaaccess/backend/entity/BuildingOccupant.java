package com.salamaaccess.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;

/**
 * Associates a user with a building so administrators can see who is expected
 * in a building and responders can see accessibility requirements for occupants.
 */
@Entity
@Table(name = "building_occupants",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_building_occupant",
                columnNames = {"building_id", "user_id"}
        ),
        indexes = {
                @Index(name = "idx_occupants_building", columnList = "building_id"),
                @Index(name = "idx_occupants_floor", columnList = "floor_id"),
                @Index(name = "idx_occupants_user", columnList = "user_id")
        })
public class BuildingOccupant extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "building_id", nullable = false)
    private Building building;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_id")
    private Floor floor;

    @Column(name = "unit_label", length = 80)
    private String unitLabel;

    /**
     * Optional sample coordinates for the illustrative floor diagram.
     * Null means the occupant has no map position and remains in the accessible list only.
     */
    @Column(name = "map_x")
    private Double mapX;

    @Column(name = "map_y")
    private Double mapY;

    public Building getBuilding() {
        return building;
    }

    public void setBuilding(Building building) {
        this.building = building;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public String getUnitLabel() {
        return unitLabel;
    }

    public void setUnitLabel(String unitLabel) {
        this.unitLabel = unitLabel;
    }

    public Double getMapX() {
        return mapX;
    }

    public void setMapX(Double mapX) {
        this.mapX = mapX;
    }

    public Double getMapY() {
        return mapY;
    }

    public void setMapY(Double mapY) {
        this.mapY = mapY;
    }
}
