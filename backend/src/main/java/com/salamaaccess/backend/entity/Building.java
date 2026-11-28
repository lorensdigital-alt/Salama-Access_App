package com.salamaaccess.backend.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "buildings", indexes = {
        @Index(name = "idx_buildings_admin", columnList = "administrator_id"),
        @Index(name = "idx_buildings_city", columnList = "city")
})
public class Building extends BaseEntity {

    @NotBlank
    @Size(max = 200)
    @Column(nullable = false, length = 200)
    private String name;

    @NotBlank
    @Size(max = 255)
    @Column(name = "address_line", nullable = false, length = 255)
    private String addressLine;

    @NotBlank
    @Size(max = 120)
    @Column(nullable = false, length = 120)
    private String city;

    @Size(max = 120)
    @Column(length = 120)
    private String region;

    @Size(max = 20)
    @Column(name = "postal_code", length = 20)
    private String postalCode;

    @Size(max = 80)
    @Column(length = 80)
    private String country;

    @DecimalMin("-90.0")
    @DecimalMax("90.0")
    @Column(precision = 10, scale = 7)
    private BigDecimal latitude;

    @DecimalMin("-180.0")
    @DecimalMax("180.0")
    @Column(precision = 10, scale = 7)
    private BigDecimal longitude;

    @Size(max = 2000)
    @Column(length = 2000)
    private String description;

    /**
     * Approved evacuation information supplied by the building administrator.
     * This is descriptive, verified content; SalamaAccess does not generate routes from it.
     */
    @Size(max = 4000)
    @Column(name = "evacuation_information", length = 4000)
    private String evacuationInformation;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "administrator_id", nullable = false)
    private User administrator;

    @OneToMany(mappedBy = "building", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Floor> floors = new ArrayList<>();

    @OneToMany(mappedBy = "building", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<EvacuationPoint> evacuationPoints = new ArrayList<>();

    public Floor addFloor(Floor floor) {
        floors.add(floor);
        floor.setBuilding(this);
        return floor;
    }

    public EvacuationPoint addEvacuationPoint(EvacuationPoint point) {
        evacuationPoints.add(point);
        point.setBuilding(this);
        return point;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getAddressLine() {
        return addressLine;
    }

    public void setAddressLine(String addressLine) {
        this.addressLine = addressLine;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String region) {
        this.region = region;
    }

    public String getPostalCode() {
        return postalCode;
    }

    public void setPostalCode(String postalCode) {
        this.postalCode = postalCode;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public BigDecimal getLatitude() {
        return latitude;
    }

    public void setLatitude(BigDecimal latitude) {
        this.latitude = latitude;
    }

    public BigDecimal getLongitude() {
        return longitude;
    }

    public void setLongitude(BigDecimal longitude) {
        this.longitude = longitude;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getEvacuationInformation() {
        return evacuationInformation;
    }

    public void setEvacuationInformation(String evacuationInformation) {
        this.evacuationInformation = evacuationInformation;
    }

    public User getAdministrator() {
        return administrator;
    }

    public void setAdministrator(User administrator) {
        this.administrator = administrator;
    }

    public List<Floor> getFloors() {
        return floors;
    }

    public List<EvacuationPoint> getEvacuationPoints() {
        return evacuationPoints;
    }
}
