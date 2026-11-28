package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.FloorPlanFileType;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * An immutable uploaded version of a floor plan. Operational guidance only
 * reads versions whose status is APPROVED and whose graph hash matches.
 */
@Entity
@Table(name = "floor_plans",
        uniqueConstraints = @UniqueConstraint(name = "uk_floor_plan_version", columnNames = {"floor_id", "version"}),
        indexes = {
                @Index(name = "idx_floor_plan_floor_status", columnList = "floor_id, status"),
                @Index(name = "idx_floor_plan_active", columnList = "active")
        })
public class FloorPlan extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "floor_id", nullable = false)
    private Floor floor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by_id")
    private User uploadedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_id")
    private User approvedBy;

    @NotNull
    @Column(nullable = false)
    private int version;

    @NotBlank
    @Size(max = 150)
    @Column(nullable = false, length = 150)
    private String label;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "file_type", nullable = false, length = 16)
    private FloorPlanFileType fileType;

    @NotBlank
    @Size(max = 100)
    @Column(name = "content_type", nullable = false, length = 100)
    private String contentType;

    @NotBlank
    @Size(max = 100)
    @Column(name = "storage_key", nullable = false, unique = true, length = 100)
    private String storageKey;

    @NotBlank
    @Size(max = 255)
    @Column(name = "original_filename", nullable = false, length = 255)
    private String originalFilename;

    @Column(name = "file_size", nullable = false)
    private long fileSize;

    @Column(name = "coordinate_width", nullable = false)
    private int coordinateWidth;

    @Column(name = "coordinate_height", nullable = false)
    private int coordinateHeight;

    @Column(name = "pdf_page")
    private Integer pdfPage;

    @NotBlank
    @Size(max = 64)
    @Column(name = "content_sha256", nullable = false, length = 64)
    private String contentSha256;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private FloorPlanStatus status = FloorPlanStatus.DRAFT;

    @Size(max = 2000)
    @Column(name = "verification_notes", length = 2000)
    private String verificationNotes;

    @Size(max = 2000)
    @Column(name = "approval_notes", length = 2000)
    private String approvalNotes;

    @Size(max = 64)
    @Column(name = "approved_graph_sha256", length = 64)
    private String approvedGraphSha256;

    @Column(name = "uploaded_at")
    private Instant uploadedAt;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "retired_at")
    private Instant retiredAt;

    @Column(nullable = false)
    private boolean active;

    @OneToMany(mappedBy = "floorPlan", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<NavigationNode> nodes = new ArrayList<>();

    @OneToMany(mappedBy = "floorPlan", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<NavigationEdge> edges = new ArrayList<>();

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public User getUploadedBy() {
        return uploadedBy;
    }

    public void setUploadedBy(User uploadedBy) {
        this.uploadedBy = uploadedBy;
    }

    public User getApprovedBy() {
        return approvedBy;
    }

    public void setApprovedBy(User approvedBy) {
        this.approvedBy = approvedBy;
    }

    public int getVersion() {
        return version;
    }

    public void setVersion(int version) {
        this.version = version;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public FloorPlanFileType getFileType() {
        return fileType;
    }

    public void setFileType(FloorPlanFileType fileType) {
        this.fileType = fileType;
    }

    public String getContentType() {
        return contentType;
    }

    public void setContentType(String contentType) {
        this.contentType = contentType;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public void setStorageKey(String storageKey) {
        this.storageKey = storageKey;
    }

    public String getOriginalFilename() {
        return originalFilename;
    }

    public void setOriginalFilename(String originalFilename) {
        this.originalFilename = originalFilename;
    }

    public long getFileSize() {
        return fileSize;
    }

    public void setFileSize(long fileSize) {
        this.fileSize = fileSize;
    }

    public int getCoordinateWidth() {
        return coordinateWidth;
    }

    public void setCoordinateWidth(int coordinateWidth) {
        this.coordinateWidth = coordinateWidth;
    }

    public int getCoordinateHeight() {
        return coordinateHeight;
    }

    public void setCoordinateHeight(int coordinateHeight) {
        this.coordinateHeight = coordinateHeight;
    }

    public Integer getPdfPage() {
        return pdfPage;
    }

    public void setPdfPage(Integer pdfPage) {
        this.pdfPage = pdfPage;
    }

    public String getContentSha256() {
        return contentSha256;
    }

    public void setContentSha256(String contentSha256) {
        this.contentSha256 = contentSha256;
    }

    public FloorPlanStatus getStatus() {
        return status;
    }

    public void setStatus(FloorPlanStatus status) {
        this.status = status;
    }

    public String getVerificationNotes() {
        return verificationNotes;
    }

    public void setVerificationNotes(String verificationNotes) {
        this.verificationNotes = verificationNotes;
    }

    public String getApprovalNotes() {
        return approvalNotes;
    }

    public void setApprovalNotes(String approvalNotes) {
        this.approvalNotes = approvalNotes;
    }

    public String getApprovedGraphSha256() {
        return approvedGraphSha256;
    }

    public void setApprovedGraphSha256(String approvedGraphSha256) {
        this.approvedGraphSha256 = approvedGraphSha256;
    }

    public Instant getUploadedAt() {
        return uploadedAt;
    }

    public void setUploadedAt(Instant uploadedAt) {
        this.uploadedAt = uploadedAt;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(Instant verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public Instant getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(Instant approvedAt) {
        this.approvedAt = approvedAt;
    }

    public Instant getRetiredAt() {
        return retiredAt;
    }

    public void setRetiredAt(Instant retiredAt) {
        this.retiredAt = retiredAt;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public List<NavigationNode> getNodes() {
        return nodes;
    }

    public List<NavigationEdge> getEdges() {
        return edges;
    }
}
