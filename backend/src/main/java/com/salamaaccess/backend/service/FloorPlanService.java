package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.FloorPlanApprovalRequest;
import com.salamaaccess.backend.dto.request.FloorPlanUploadRequest;
import com.salamaaccess.backend.dto.request.FloorPlanVerificationRequest;
import com.salamaaccess.backend.dto.request.NavigationEdgeRequest;
import com.salamaaccess.backend.dto.request.NavigationNodeRequest;
import com.salamaaccess.backend.dto.response.FloorPlanResponse;
import com.salamaaccess.backend.dto.response.NavigationEdgeResponse;
import com.salamaaccess.backend.dto.response.NavigationNodeResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.ProcedureStatus;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.exception.ConflictException;
import com.salamaaccess.backend.exception.FileValidationException;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.EvacuationPointRepository;
import com.salamaaccess.backend.repository.EvacuationProcedureRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.service.navigation.NavigationGraphService;
import com.salamaaccess.backend.service.storage.FloorPlanStorageService;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.Instant;
import java.util.List;
import java.util.Set;

/** Upload, draft editing, verification, and explicit approval of immutable plan versions. */
@Service
public class FloorPlanService {

    private static final Set<NavigationNodeType> DESTINATION_TYPES = Set.of(
            NavigationNodeType.ACCESSIBLE_EXIT, NavigationNodeType.EMERGENCY_EXIT,
            NavigationNodeType.REFUGE_AREA, NavigationNodeType.ASSEMBLY_POINT);

    private final FloorPlanRepository planRepository;
    private final FloorRepository floorRepository;
    private final NavigationNodeRepository nodeRepository;
    private final NavigationEdgeRepository edgeRepository;
    private final EvacuationProcedureRepository procedureRepository;
    private final EvacuationPointRepository evacuationPointRepository;
    private final BuildingAccessService accessService;
    private final CurrentUserService currentUserService;
    private final FloorPlanStorageService storageService;
    private final NavigationGraphService graphService;
    private final RealtimeEventService realtimeEventService;

    public FloorPlanService(FloorPlanRepository planRepository,
                            FloorRepository floorRepository,
                            NavigationNodeRepository nodeRepository,
                            NavigationEdgeRepository edgeRepository,
                            EvacuationProcedureRepository procedureRepository,
                            EvacuationPointRepository evacuationPointRepository,
                            BuildingAccessService accessService,
                            CurrentUserService currentUserService,
                            FloorPlanStorageService storageService,
                            NavigationGraphService graphService,
                            RealtimeEventService realtimeEventService) {
        this.planRepository = planRepository;
        this.floorRepository = floorRepository;
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
        this.procedureRepository = procedureRepository;
        this.evacuationPointRepository = evacuationPointRepository;
        this.accessService = accessService;
        this.currentUserService = currentUserService;
        this.storageService = storageService;
        this.graphService = graphService;
        this.realtimeEventService = realtimeEventService;
    }

    @Transactional
    public FloorPlanResponse upload(SalamaAccessUserDetails principal, FloorPlanUploadRequest request) {
        User actor = currentUserService.require(principal);
        Floor floor = floorRepository.findById(request.floorId())
                .orElseThrow(() -> new ResourceNotFoundException("Floor", request.floorId()));
        Building building = accessService.requireAdminPlan(actor, floorPlanFor(floor));
        accessService.requireAdmin(actor, building);

        FloorPlanStorageService.StoredFile stored = storageService.store(
                request.file(), request.coordinateWidth(), request.coordinateHeight());
        FloorPlan plan = new FloorPlan();
        plan.setFloor(floor);
        plan.setUploadedBy(actor);
        plan.setVersion(nextVersion(floor.getId()));
        plan.setLabel(request.label() == null || request.label().isBlank()
                ? stored.originalFilename() : request.label().trim());
        plan.setFileType(stored.fileType());
        plan.setContentType(stored.contentType());
        plan.setStorageKey(stored.storageKey());
        plan.setOriginalFilename(stored.originalFilename());
        plan.setFileSize(stored.fileSize());
        plan.setCoordinateWidth(stored.coordinateWidth());
        plan.setCoordinateHeight(stored.coordinateHeight());
        plan.setPdfPage(request.pdfPage());
        plan.setContentSha256(stored.sha256());
        plan.setStatus(FloorPlanStatus.DRAFT);
        plan.setUploadedAt(Instant.now());
        plan.setActive(false);
        return FloorPlanResponse.from(planRepository.save(plan));
    }

    @Transactional(readOnly = true)
    public FloorPlanResponse get(Long planId) {
        return FloorPlanResponse.from(requirePlan(planId));
    }

    @Transactional(readOnly = true)
    public List<FloorPlanResponse> listForFloor(Long floorId) {
        return planRepository.findByFloorIdOrderByVersionDesc(floorId).stream()
                .map(FloorPlanResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public FloorPlanStream stream(Long planId) {
        FloorPlan plan = requirePlan(planId);
        try {
            return new FloorPlanStream(storageService.open(plan.getStorageKey()), plan.getContentType(),
                    plan.getFileSize(), plan.getOriginalFilename());
        } catch (java.io.IOException ex) {
            throw new FileValidationException("Stored floor plan is unavailable");
        }
    }

    @Transactional
    public NavigationNodeResponse createNode(SalamaAccessUserDetails principal, Long planId, NavigationNodeRequest request) {
        FloorPlan plan = editablePlan(principal, planId);
        NavigationNode node = new NavigationNode();
        apply(node, plan, request);
        return NavigationNodeResponse.from(nodeRepository.save(node));
    }

    @Transactional
    public NavigationNodeResponse updateNode(SalamaAccessUserDetails principal, Long nodeId, NavigationNodeRequest request) {
        NavigationNode node = editableNode(principal, nodeId);
        apply(node, node.getFloorPlan(), request);
        return NavigationNodeResponse.from(nodeRepository.save(node));
    }

    @Transactional
    public void deleteNode(SalamaAccessUserDetails principal, Long nodeId) {
        NavigationNode node = editableNode(principal, nodeId);
        List<NavigationEdge> edges = edgeRepository.findByFloorPlanIdOrderByIdAsc(node.getFloorPlan().getId());
        List<NavigationEdge> referencing = edges.stream()
                .filter(edge -> sameId(edge.getFromNode(), node.getId()) || sameId(edge.getToNode(), node.getId()))
                .toList();
        edgeRepository.deleteAll(referencing);
        nodeRepository.delete(node);
    }

    @Transactional
    public NavigationEdgeResponse createEdge(SalamaAccessUserDetails principal, Long planId, NavigationEdgeRequest request) {
        FloorPlan plan = editablePlan(principal, planId);
        NavigationEdge edge = new NavigationEdge();
        apply(edge, plan, request);
        return NavigationEdgeResponse.from(edgeRepository.save(edge));
    }

    @Transactional
    public NavigationEdgeResponse updateEdge(SalamaAccessUserDetails principal, Long edgeId, NavigationEdgeRequest request) {
        NavigationEdge edge = editableEdge(principal, edgeId);
        apply(edge, edge.getFloorPlan(), request);
        return NavigationEdgeResponse.from(edgeRepository.save(edge));
    }

    @Transactional
    public void deleteEdge(SalamaAccessUserDetails principal, Long edgeId) {
        edgeRepository.delete(editableEdge(principal, edgeId));
    }

    @Transactional
    public FloorPlanResponse verify(SalamaAccessUserDetails principal, Long planId, FloorPlanVerificationRequest request) {
        FloorPlan plan = editablePlan(principal, planId);
        if (!request.checklistConfirmed()) {
            throw new IllegalStateException("The verification checklist must be confirmed before verification");
        }
        plan.setVerificationNotes(request.verificationNotes().trim());
        plan.setStatus(FloorPlanStatus.PENDING_VERIFICATION);
        plan.setVerifiedAt(Instant.now());
        return FloorPlanResponse.from(planRepository.save(plan));
    }

    @Transactional
    public FloorPlanResponse approve(SalamaAccessUserDetails principal, Long planId, FloorPlanApprovalRequest request) {
        FloorPlan plan = requirePlan(planId);
        User actor = currentUserService.require(principal);
        accessService.requireAdminPlan(actor, plan);
        if (plan.getStatus() != FloorPlanStatus.PENDING_VERIFICATION) {
            throw new ConflictException("Only a verified plan version can be approved");
        }
        NavigationGraph graph = graphService.build(plan);
        EvacuationProcedure procedure = validateForApproval(plan, graph);
        String graphHash = HashUtil.sha256(graph.canonicalHash() + "|" + procedure.getContentSha256());

        planRepository.findByFloorIdAndStatusOrderByVersionDesc(
                        plan.getFloor().getId(), FloorPlanStatus.APPROVED).stream()
                .filter(previous -> !previous.getId().equals(plan.getId()))
                .forEach(previous -> {
                    previous.setStatus(FloorPlanStatus.ARCHIVED);
                    previous.setActive(false);
                    previous.setRetiredAt(Instant.now());
                    planRepository.save(previous);
                });
        plan.setApprovalNotes(request.approvalNotes().trim());
        plan.setApprovedGraphSha256(graphHash);
        plan.setStatus(FloorPlanStatus.APPROVED);
        plan.setActive(true);
        plan.setApprovedAt(Instant.now());
        plan.setApprovedBy(actor);
        FloorPlanResponse response = FloorPlanResponse.from(planRepository.save(plan));
        realtimeEventService.publish(RealtimeEvent.of(
                RealtimeEventType.FLOOR_PLAN_APPROVED,
                null,
                plan.getFloor().getBuilding().getId(),
                plan.getId(),
                plan.getStatus().name(),
                plan.getFloor().getLabel(),
                "Floor plan version " + plan.getVersion() + " approved for "
                        + plan.getFloor().getBuilding().getName() + " · " + plan.getFloor().getLabel() + "."));
        return response;
    }

    private EvacuationProcedure validateForApproval(FloorPlan plan, NavigationGraph graph) {
        if (graph.nodes().isEmpty() || graph.edges().isEmpty()) {
            throw new IllegalStateException("A plan cannot be approved without nodes and edges");
        }
        boolean hasDestination = graph.nodes().values().stream()
                .anyMatch(node -> DESTINATION_TYPES.contains(node.getNodeType())
                        && node.getVerificationStatus() == VerificationStatus.VERIFIED
                        && node.getApprovalStatus() == ApprovalStatus.APPROVED);
        if (!hasDestination) {
            throw new IllegalStateException("An approved exit, refuge, or assembly destination is required");
        }
        boolean invalidNode = graph.nodes().values().stream().anyMatch(node ->
                !node.isTraversable()
                        || node.getVerificationStatus() != VerificationStatus.VERIFIED
                        || node.getApprovalStatus() != ApprovalStatus.APPROVED
                        || node.getHazardStatus() != HazardStatus.CLEAR);
        if (invalidNode) {
            throw new IllegalStateException("Every node required for guidance must be verified, approved and hazard-free");
        }
        boolean invalidEdge = graph.edges().values().stream().anyMatch(edge ->
                edge.getVerificationStatus() != VerificationStatus.VERIFIED
                        || edge.getApprovalStatus() != ApprovalStatus.APPROVED
                        || edge.getHazardStatus() != HazardStatus.CLEAR);
        if (invalidEdge) {
            throw new IllegalStateException("Every edge required for guidance must be verified, approved and hazard-free");
        }
        Long buildingId = plan.getFloor().getBuilding().getId();
        EvacuationProcedure procedure = procedureRepository
                .findFirstByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
                        buildingId, com.salamaaccess.backend.enums.IncidentType.FIRE, ProcedureStatus.APPROVED)
                .orElseThrow(() -> new IllegalStateException(
                        "An approved FIRE procedure is required before a plan can be approved"));
        if (procedure.getContentSha256() == null) {
            throw new IllegalStateException("The approved procedure has no content hash");
        }
        return procedure;
    }

    private void apply(NavigationNode node, FloorPlan plan, NavigationNodeRequest request) {
        node.setFloorPlan(plan);
        node.setEvacuationPoint(request.evacuationPointId() == null ? null
                : evacuationPointRepository.findByIdAndBuildingId(
                        request.evacuationPointId(), plan.getFloor().getBuilding().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Evacuation point", request.evacuationPointId())));
        node.setLabel(request.label().trim());
        node.setNodeType(request.nodeType());
        node.setRelativeX(request.relativeX());
        node.setRelativeY(request.relativeY());
        node.setTraversable(request.traversable() == null || request.traversable());
        node.setWheelchairAccessible(Boolean.TRUE.equals(request.wheelchairAccessible()));
        node.setStepFree(Boolean.TRUE.equals(request.stepFree()));
        node.setRequiresAssistance(Boolean.TRUE.equals(request.requiresAssistance()));
        node.setOrdinaryLift(Boolean.TRUE.equals(request.ordinaryLift()));
        node.setVerificationStatus(request.verificationStatus() == null
                ? VerificationStatus.UNVERIFIED : request.verificationStatus());
        node.setApprovalStatus(request.approvalStatus() == null
                ? ApprovalStatus.PENDING : request.approvalStatus());
        node.setHazardStatus(request.hazardStatus() == null ? HazardStatus.CLEAR : request.hazardStatus());
        node.setDescription(request.description());
        Instant now = Instant.now();
        if (node.getVerificationStatus() == VerificationStatus.VERIFIED && node.getVerifiedAt() == null) {
            node.setVerifiedAt(now);
        }
        if (node.getApprovalStatus() == ApprovalStatus.APPROVED && node.getApprovedAt() == null) {
            node.setApprovedAt(now);
        }
    }

    private void apply(NavigationEdge edge, FloorPlan plan, NavigationEdgeRequest request) {
        NavigationNode from = requireNode(plan.getId(), request.fromNodeId());
        NavigationNode to = requireNode(plan.getId(), request.toNodeId());
        if (from.getId().equals(to.getId())) {
            throw new IllegalStateException("An edge cannot connect a node to itself");
        }
        edge.setFloorPlan(plan);
        edge.setFromNode(from);
        edge.setToNode(to);
        edge.setDistanceMeters(request.distanceMeters());
        edge.setConnectionType(request.connectionType());
        edge.setBidirectional(request.bidirectional() == null || request.bidirectional());
        edge.setWheelchairAccessible(Boolean.TRUE.equals(request.wheelchairAccessible()));
        edge.setStepFree(Boolean.TRUE.equals(request.stepFree()));
        edge.setRequiresAssistance(Boolean.TRUE.equals(request.requiresAssistance()));
        edge.setOrdinaryLift(Boolean.TRUE.equals(request.ordinaryLift())
                || request.connectionType() == com.salamaaccess.backend.enums.ConnectionType.LIFT);
        edge.setVerificationStatus(request.verificationStatus() == null
                ? VerificationStatus.UNVERIFIED : request.verificationStatus());
        edge.setApprovalStatus(request.approvalStatus() == null
                ? ApprovalStatus.PENDING : request.approvalStatus());
        edge.setHazardStatus(request.hazardStatus() == null ? HazardStatus.CLEAR : request.hazardStatus());
        edge.setDescription(request.description());
        Instant now = Instant.now();
        if (edge.getVerificationStatus() == VerificationStatus.VERIFIED && edge.getVerifiedAt() == null) {
            edge.setVerifiedAt(now);
        }
        if (edge.getApprovalStatus() == ApprovalStatus.APPROVED && edge.getApprovedAt() == null) {
            edge.setApprovedAt(now);
        }
    }

    private FloorPlan editablePlan(SalamaAccessUserDetails principal, Long planId) {
        FloorPlan plan = requirePlan(planId);
        accessService.requireAdminPlan(currentUserService.require(principal), plan);
        requireEditable(plan);
        return plan;
    }

    private NavigationNode editableNode(SalamaAccessUserDetails principal, Long nodeId) {
        NavigationNode node = nodeRepository.findById(nodeId)
                .orElseThrow(() -> new ResourceNotFoundException("Navigation node", nodeId));
        accessService.requireAdminPlan(currentUserService.require(principal), node.getFloorPlan());
        requireEditable(node.getFloorPlan());
        return node;
    }

    private NavigationEdge editableEdge(SalamaAccessUserDetails principal, Long edgeId) {
        NavigationEdge edge = edgeRepository.findById(edgeId)
                .orElseThrow(() -> new ResourceNotFoundException("Navigation edge", edgeId));
        accessService.requireAdminPlan(currentUserService.require(principal), edge.getFloorPlan());
        requireEditable(edge.getFloorPlan());
        return edge;
    }

    private void requireEditable(FloorPlan plan) {
        if (plan.getStatus() == FloorPlanStatus.APPROVED) {
            throw new ConflictException("An approved plan version is immutable; upload a new version to edit it");
        }
    }

    private NavigationNode requireNode(Long planId, Long nodeId) {
        return nodeRepository.findByIdAndFloorPlanId(nodeId, planId)
                .orElseThrow(() -> new ResourceNotFoundException("Navigation node", nodeId));
    }

    private FloorPlan requirePlan(Long planId) {
        return planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor plan", planId));
    }

    private FloorPlan floorPlanFor(Floor floor) {
        FloorPlan proxy = new FloorPlan();
        proxy.setFloor(floor);
        return proxy;
    }

    private int nextVersion(Long floorId) {
        return planRepository.findByFloorIdOrderByVersionDesc(floorId).stream()
                .mapToInt(FloorPlan::getVersion)
                .max().orElse(0) + 1;
    }

    private boolean sameId(NavigationNode node, Long id) {
        return node != null && id != null && id.equals(node.getId());
    }

    public record FloorPlanStream(InputStream input, String contentType, long size, String filename) {
    }
}
