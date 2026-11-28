package com.salamaaccess.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "guidance_steps",
        uniqueConstraints = @UniqueConstraint(name = "uk_guidance_step_number",
                columnNames = {"route_id", "step_number"}))
public class GuidanceStep extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "route_id", nullable = false)
    private GuidanceRoute route;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_node_id")
    private NavigationNode fromNode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_node_id")
    private NavigationNode toNode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edge_id")
    private NavigationEdge edge;

    @Column(name = "step_number", nullable = false)
    private int stepNumber;

    @NotBlank
    @Size(max = 1000)
    @Column(nullable = false, length = 1000)
    private String instruction;

    @Column(name = "distance_meters")
    private Double distanceMeters;

    @Column(name = "is_accessible", nullable = false)
    private boolean accessible;

    @Size(max = 1000)
    @Column(length = 1000)
    private String warnings;

    public GuidanceRoute getRoute() {
        return route;
    }

    public void setRoute(GuidanceRoute route) {
        this.route = route;
    }

    public NavigationNode getFromNode() {
        return fromNode;
    }

    public void setFromNode(NavigationNode fromNode) {
        this.fromNode = fromNode;
    }

    public NavigationNode getToNode() {
        return toNode;
    }

    public void setToNode(NavigationNode toNode) {
        this.toNode = toNode;
    }

    public NavigationEdge getEdge() {
        return edge;
    }

    public void setEdge(NavigationEdge edge) {
        this.edge = edge;
    }

    public int getStepNumber() {
        return stepNumber;
    }

    public void setStepNumber(int stepNumber) {
        this.stepNumber = stepNumber;
    }

    public String getInstruction() {
        return instruction;
    }

    public void setInstruction(String instruction) {
        this.instruction = instruction;
    }

    public Double getDistanceMeters() {
        return distanceMeters;
    }

    public void setDistanceMeters(Double distanceMeters) {
        this.distanceMeters = distanceMeters;
    }

    public boolean isAccessible() {
        return accessible;
    }

    public void setAccessible(boolean accessible) {
        this.accessible = accessible;
    }

    public String getWarnings() {
        return warnings;
    }

    public void setWarnings(String warnings) {
        this.warnings = warnings;
    }
}
