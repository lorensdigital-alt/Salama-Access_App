package com.salamaaccess.backend.config;

import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EvacuationPoint;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.OccupantLocation;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.EvacuationPointType;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.ProcedureStatus;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.SensorSource;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.repository.AccessibilityProfileRepository;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.EvacuationPointRepository;
import com.salamaaccess.backend.repository.EvacuationProcedureRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.HazardEventRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.repository.OccupantLocationRepository;
import com.salamaaccess.backend.repository.UserRepository;
import com.salamaaccess.backend.service.HashUtil;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.service.storage.FloorPlanStorageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Seeds the TechSavanna Hack 1.0 demonstration scenario. Every generated
 * building record is explicitly labelled SIMULATED / UNVERIFIED so it cannot
 * be mistaken for approved evacuation information.
 */
@Component
@Profile("!test & !prod")
@Order(1)
public class DemoDataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataInitializer.class);
    private static final String BUILDING_NAME = "Zetech University \u2013 Main Building";
    private static final String CITY = "Nairobi";
    private static final String SIMULATED = "SIMULATED / UNVERIFIED demo data for TechSavanna Hack 1.0. ";
    private static final byte[] DEMO_PLAN_BYTES = demoPlanBytes();

    private final DemoDataProperties properties;
    private final UserRepository userRepository;
    private final AccessibilityProfileRepository profileRepository;
    private final BuildingRepository buildingRepository;
    private final FloorRepository floorRepository;
    private final EvacuationPointRepository evacuationPointRepository;
    private final BuildingOccupantRepository occupantRepository;
    private final PasswordEncoder passwordEncoder;
    private final FloorPlanRepository planRepository;
    private final NavigationNodeRepository nodeRepository;
    private final NavigationEdgeRepository edgeRepository;
    private final EvacuationProcedureRepository procedureRepository;
    private final OccupantLocationRepository locationRepository;
    private final HazardEventRepository hazardRepository;
    private final FloorPlanStorageService storageService;
    private final GuidanceProperties guidanceProperties;

    /** Preserved constructor used by existing callers. */
    public DemoDataInitializer(DemoDataProperties properties,
                               UserRepository userRepository,
                               AccessibilityProfileRepository profileRepository,
                               BuildingRepository buildingRepository,
                               FloorRepository floorRepository,
                               EvacuationPointRepository evacuationPointRepository,
                               BuildingOccupantRepository occupantRepository,
                               PasswordEncoder passwordEncoder) {
        this(properties, userRepository, profileRepository, buildingRepository, floorRepository,
                evacuationPointRepository, occupantRepository, passwordEncoder,
                null, null, null, null, null, null, null, null);
    }

    @Autowired
    public DemoDataInitializer(DemoDataProperties properties,
                               UserRepository userRepository,
                               AccessibilityProfileRepository profileRepository,
                               BuildingRepository buildingRepository,
                               FloorRepository floorRepository,
                               EvacuationPointRepository evacuationPointRepository,
                               BuildingOccupantRepository occupantRepository,
                               PasswordEncoder passwordEncoder,
                               FloorPlanRepository planRepository,
                               NavigationNodeRepository nodeRepository,
                               NavigationEdgeRepository edgeRepository,
                               EvacuationProcedureRepository procedureRepository,
                               OccupantLocationRepository locationRepository,
                               HazardEventRepository hazardRepository,
                               FloorPlanStorageService storageService,
                               GuidanceProperties guidanceProperties) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.buildingRepository = buildingRepository;
        this.floorRepository = floorRepository;
        this.evacuationPointRepository = evacuationPointRepository;
        this.occupantRepository = occupantRepository;
        this.passwordEncoder = passwordEncoder;
        this.planRepository = planRepository;
        this.nodeRepository = nodeRepository;
        this.edgeRepository = edgeRepository;
        this.procedureRepository = procedureRepository;
        this.locationRepository = locationRepository;
        this.hazardRepository = hazardRepository;
        this.storageService = storageService;
        this.guidanceProperties = guidanceProperties;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.enabled()) {
            log.info("SalamaAccess demo data initializer is disabled");
            return;
        }
        String password = properties.password();
        if (password == null || password.length() < 8) {
            throw new IllegalStateException("SALAMA_ACCESS_DEMO_PASSWORD must be at least 8 characters");
        }

        User admin = ensureUser(properties.adminEmail(), "Demo", "Administrator", Role.ADMIN, password);
        User responder = ensureUser(properties.responderEmail(), "Demo", "Responder", Role.RESPONDER, password);
        Building building = ensureBuilding(admin);
        Map<Integer, Floor> floors = ensureFloors(building);
        ensureEvacuationPoints(building, floors);

        User amina = ensureOccupant(
                properties.firstOccupantEmail(), "Amina", "Otieno", "+254 700 000 001",
                building, floors.get(3), "SIMULATED Room 3.14", 240.0, 180.0,
                Set.of(
                        AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.MOBILITY_ASSISTANCE,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE
                ),
                true,
                "Uses a wheelchair and needs a step-free route. Do not attempt an unaided transfer.",
                "Give short spoken instructions and confirm understanding before moving."
        );
        User brian = ensureOccupant(
                properties.secondOccupantEmail(), "Brian", "Kimani", "+254 700 000 002",
                building, floors.get(3), "SIMULATED Room 3.08", 430.0, 260.0,
                Set.of(AccessibilityRequirement.VISUAL_ALERTS),
                false,
                "Moves independently but may not hear spoken alarms.",
                "Use visual or text alerts. Do not rely on audio announcements alone."
        );
        User chloe = ensureOccupant(
                properties.thirdOccupantEmail(), "Chloe", "Mwangi", "+254 700 000 003",
                building, floors.get(3), "SIMULATED Room 3.21", 560.0, 420.0,
                Set.of(AccessibilityRequirement.AUDIO_INSTRUCTIONS),
                false,
                "Moves independently but needs spoken directional guidance.",
                "Speak clearly and repeat instructions at each turn. Do not rely on visual signage alone."
        );
        if (guidanceProperties.demoGuidanceEnabled()) {
            ensureGuidanceData(admin, building, floors.get(3), amina, brian, chloe);
        }

        log.info("TechSavanna demo scenario ready: {} (floors: Ground, First, Third only)", BUILDING_NAME);
        log.info("Demo accounts: {}, {}, and three third-floor occupants (password: {})",
                properties.adminEmail(), properties.responderEmail(), password);
    }

    private User ensureUser(String email, String firstName, String lastName, Role role, String password) {
        String normalizedEmail = normalize(email);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElseGet(User::new);
        boolean isNew = user.getId() == null;
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setRole(role);
        user.setEnabled(true);
        User saved = userRepository.save(user);
        log.info("Demo {} account {} {}", role.name().toLowerCase(Locale.ROOT),
                isNew ? "created" : "refreshed", normalizedEmail);
        return saved;
    }

    private Building ensureBuilding(User admin) {
        Building building = buildingRepository
                .findByAdministratorId(admin.getId()).stream()
                .filter(candidate -> BUILDING_NAME.equalsIgnoreCase(candidate.getName()))
                .findFirst()
                .orElseGet(() -> buildingRepository.findAllByOrderByNameAsc().stream()
                        .filter(candidate -> BUILDING_NAME.equalsIgnoreCase(candidate.getName())
                                && CITY.equalsIgnoreCase(candidate.getCity()))
                        .findFirst()
                        .orElse(null));

        if (building == null) {
            building = new Building();
            building.setName(BUILDING_NAME);
            building.setAddressLine("SIMULATED University Way Campus");
            building.setCity(CITY);
            building.setCountry("Kenya");
            building.setLatitude(new BigDecimal("-1.2921000"));
            building.setLongitude(new BigDecimal("36.8219000"));
        }
        building.setAdministrator(admin);
        building.setDescription(SIMULATED + "Three-floor university building used only for the emergency workflow demo.");
        building.setEvacuationInformation(SIMULATED
                + "Proceed to the designated refuge area on your floor and await assistance from the emergency response team. "
                + "Exit, refuge and assembly point labels are illustrative only. "
                + "Verify all locations with the building warden before using this information.");
        return buildingRepository.save(building);
    }

    private Map<Integer, Floor> ensureFloors(Building building) {
        List<Floor> secondFloors = building.getFloors().stream()
                .filter(floor -> floor.getFloorNumber() != null && floor.getFloorNumber() == 2)
                .toList();
        if (!secondFloors.isEmpty()) {
            building.getFloors().removeAll(secondFloors);
            floorRepository.deleteAll(secondFloors);
            log.warn("Removed SIMULATED Second Floor records; the demo building has no second floor");
        }

        Map<Integer, Floor> floors = new LinkedHashMap<>();
        floors.put(0, ensureFloor(building, 0, "Ground Floor", 2, "SIMULATED-FLOORPLAN-GROUND"));
        floors.put(1, ensureFloor(building, 1, "First Floor", 1, "SIMULATED-FLOORPLAN-FIRST"));
        floors.put(3, ensureFloor(building, 3, "Third Floor", 2, "SIMULATED-FLOORPLAN-THIRD"));
        return floors;
    }

    private Floor ensureFloor(Building building, int number, String label, int accessibleExits, String reference) {
        Floor floor = floorRepository.findByBuildingIdOrderByFloorNumberAsc(building.getId()).stream()
                .filter(candidate -> number == candidate.getFloorNumber())
                .findFirst()
                .orElseGet(Floor::new);
        boolean isNew = floor.getId() == null;
        floor.setBuilding(building);
        floor.setFloorNumber(number);
        floor.setLabel(label);
        floor.setAccessibleExitCount(accessibleExits);
        floor.setFloorPlanReference(reference);
        floor.setNotes(SIMULATED
                + "Illustrative layout only. No verified route is implied; confirm with building wardens.");
        Floor saved = isNew ? building.addFloor(floor) : floor;
        return floorRepository.save(saved);
    }

    private void ensureEvacuationPoints(Building building, Map<Integer, Floor> floors) {
        ensurePoint(building, floors.get(0), "SIMULATED Emergency Exit – Main Entrance",
                EvacuationPointType.EMERGENCY_EXIT, true, 40,
                "Illustrative ground-floor exit beside the main lobby.");
        ensurePoint(building, floors.get(0), "SIMULATED Accessible Exit – West Ramp",
                EvacuationPointType.ACCESSIBLE_EXIT, true, 20,
                "Illustrative step-free exit at the west ramp.");
        ensurePoint(building, floors.get(1), "SIMULATED Emergency Exit – North Stairwell",
                EvacuationPointType.EMERGENCY_EXIT, false, 35,
                "Illustrative stair exit on the first floor.");
        ensurePoint(building, floors.get(1), "SIMULATED Refuge Area – First Floor Landing",
                EvacuationPointType.REFUGE_AREA, true, 12,
                "Illustrative waiting area for people who cannot use stairs.");
        ensurePoint(building, floors.get(3), "SIMULATED Accessible Exit – East Lift Lobby",
                EvacuationPointType.ACCESSIBLE_EXIT, true, 18,
                "Illustrative step-free assembly point on the third floor.");
        ensurePoint(building, floors.get(3), "SIMULATED Emergency Exit – South Stairwell",
                EvacuationPointType.EMERGENCY_EXIT, false, 35,
                "Illustrative stair exit on the third floor.");
        ensurePoint(building, floors.get(3), "SIMULATED Refuge Area – Third Floor West Alcove",
                EvacuationPointType.REFUGE_AREA, true, 10,
                "Illustrative refuge alcove; not a verified place of safety.");
        ensurePoint(building, null, "SIMULATED Assembly Point – Sports Field",
                EvacuationPointType.ASSEMBLY_POINT, true, 300,
                "Illustrative building-wide assembly point outside the campus gate.");
    }

    private void ensurePoint(Building building, Floor floor, String name, EvacuationPointType type,
                             boolean wheelchairAccessible, Integer capacity, String illustrativeDetail) {
        EvacuationPoint point = evacuationPointRepository
                .findByBuildingIdAndNameIgnoreCase(building.getId(), name)
                .orElseGet(EvacuationPoint::new);
        point.setBuilding(building);
        point.setFloor(floor);
        point.setName(name);
        point.setPointType(type);
        point.setWheelchairAccessible(wheelchairAccessible);
        point.setCapacity(capacity);
        point.setDescription(SIMULATED + illustrativeDetail);
        point.setInstructions(SIMULATED
                + "Do not follow this label without independent verification by the building warden.");
        evacuationPointRepository.save(point);
    }

    private User ensureOccupant(String email, String firstName, String lastName, String phone,
                                Building building, Floor floor, String unitLabel,
                                Double mapX, Double mapY,
                                Set<AccessibilityRequirement> requirements,
                                boolean designatedAssistant,
                                String mobilityNotes, String communicationNotes) {
        User user = ensureUser(email, firstName, lastName, Role.INDIVIDUAL, properties.password());
        user.setPhone(phone);
        userRepository.save(user);

        AccessibilityProfile profile = profileRepository.findByUserId(user.getId()).orElseGet(AccessibilityProfile::new);
        profile.setUser(user);
        // Re-seeding must reset stale demo requirements, not merge them with older scenario data.
        Set<AccessibilityRequirement> seededRequirements = new LinkedHashSet<>(requirements);
        Set<AccessibilityRequirement> currentRequirements = profile.getRequirements();
        if (currentRequirements == null) {
            profile.setRequirements(seededRequirements);
        } else {
            currentRequirements.clear();
            currentRequirements.addAll(seededRequirements);
        }
        profile.setRequiresDesignatedAssistant(designatedAssistant);
        profile.setMobilityNotes(SIMULATED + mobilityNotes);
        profile.setCommunicationNotes(SIMULATED + communicationNotes);
        profile.setPreferredLanguage("English");
        profileRepository.save(profile);

        BuildingOccupant occupant = occupantRepository
                .findByBuildingIdAndUserId(building.getId(), user.getId())
                .orElseGet(BuildingOccupant::new);
        occupant.setBuilding(building);
        occupant.setUser(user);
        occupant.setFloor(floor);
        occupant.setUnitLabel(unitLabel);
        occupant.setMapX(mapX);
        occupant.setMapY(mapY);
        occupantRepository.save(occupant);
        return user;
    }

    private void ensureGuidanceData(User admin, Building building, Floor thirdFloor,
                                    User amina, User brian, User chloe) {
        EvacuationProcedure procedure = ensureProcedure(admin, building);
        FloorPlan plan = ensurePlan(admin, thirdFloor);

        NavigationNode entry = ensureNode(plan, "SIMULATED Entry / Stair Landing",
                NavigationNodeType.STAIRCASE, 0.10, 0.30, true);
        NavigationNode hallA = ensureNode(plan, "SIMULATED Hall A",
                NavigationNodeType.CORRIDOR, 0.30, 0.30, true);
        NavigationNode hallB = ensureNode(plan, "SIMULATED Hall B",
                NavigationNodeType.CORRIDOR, 0.55, 0.44, true);
        NavigationNode room314 = ensureNode(plan, "SIMULATED Room 3.14",
                NavigationNodeType.ROOM, 0.30, 0.305, true);
        NavigationNode room308 = ensureNode(plan, "SIMULATED Room 3.08",
                NavigationNodeType.ROOM, 0.54, 0.44, true);
        NavigationNode room321 = ensureNode(plan, "SIMULATED Room 3.21",
                NavigationNodeType.ROOM, 0.70, 0.71, true);
        NavigationNode refuge = ensureNode(plan, "SIMULATED Refuge Alcove",
                NavigationNodeType.REFUGE_AREA, 0.60, 0.75, true);
        NavigationNode exitEast = ensureNode(plan, "SIMULATED Accessible Exit",
                NavigationNodeType.ACCESSIBLE_EXIT, 0.90, 0.85, true);
        NavigationNode stairSouth = ensureNode(plan, "SIMULATED South Stair Exit",
                NavigationNodeType.EMERGENCY_EXIT, 0.05, 0.85, false);
        NavigationNode assembly = ensureNode(plan, "SIMULATED Assembly Point",
                NavigationNodeType.ASSEMBLY_POINT, 0.95, 0.95, true);
        NavigationNode restricted = ensureNode(plan, "SIMULATED Restricted Plant Room",
                NavigationNodeType.RESTRICTED_AREA, 0.15, 0.70, false);

        NavigationEdge entryToHallA = ensureEdge(plan, entry, hallA, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, hallA, room314, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, hallA, hallB, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, hallB, room308, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, hallB, room321, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, room321, refuge, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, refuge, exitEast, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, hallA, stairSouth, ConnectionType.STAIRCASE, false, false);
        ensureEdge(plan, exitEast, assembly, ConnectionType.CORRIDOR, true, true);
        ensureEdge(plan, entry, hallB, ConnectionType.LIFT, true, true);

        NavigationGraph graph = NavigationGraph.of(plan.getId(),
                nodeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()),
                edgeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()));
        plan.setApprovedGraphSha256(HashUtil.sha256(
                graph.canonicalHash() + "|" + procedure.getContentSha256()));
        planRepository.save(plan);

        ensureLocation(admin, building, amina, thirdFloor, 0.30, 0.305);
        ensureLocation(admin, building, brian, thirdFloor, 0.54, 0.44);
        ensureLocation(admin, building, chloe, thirdFloor, 0.70, 0.71);
        ensureHazard(admin, thirdFloor, entryToHallA);
    }

    private EvacuationProcedure ensureProcedure(User admin, Building building) {
        EvacuationProcedure procedure = procedureRepository
                .findFirstByBuildingIdAndIncidentTypeAndStatusOrderByVersionDesc(
                        building.getId(), IncidentType.FIRE, ProcedureStatus.APPROVED)
                .orElseGet(EvacuationProcedure::new);
        boolean isNew = procedure.getId() == null;
        procedure.setBuilding(building);
        procedure.setIncidentType(IncidentType.FIRE);
        procedure.setStatus(ProcedureStatus.APPROVED);
        procedure.setEvacuationAllowed(true);
        if (isNew) {
            procedure.setVersion(1);
        }
        procedure.setApprovedInstructions(SIMULATED
                + "Do not use ordinary lifts. If the route is clear, move to the nearest verified exit. "
                + "If it is blocked, follow the accessible-route and refuge instructions below.");
        procedure.setAccessibleRoutePolicy(SIMULATED
                + "Step-free corridors are preferred; ordinary lifts are prohibited during a fire.");
        procedure.setAssistedEvacuationProcedure(SIMULATED
                + "A trained assistant accompanies occupants who request help; do not attempt an unaided transfer.");
        procedure.setRefugeProcedure(SIMULATED
                + "Move to the SIMULATED west refuge alcove, call the responder channel, and wait for help.");
        procedure.setShelterProcedure(SIMULATED
                + "If the route out is blocked, move to the verified refuge area and await responder instruction.");
        procedure.setProhibitedActions(SIMULATED + "Do not use ordinary lifts or unverified shortcuts.");
        procedure.setSourceReference("TechSavanna Hack 1.0 simulated scenario");
        procedure.setContentSha256(HashUtil.sha256(procedure.getApprovedInstructions() + "|"
                + procedure.getRefugeProcedure() + "|" + procedure.getProhibitedActions()));
        procedure.setApprovedBy(admin);
        if (procedure.getApprovedAt() == null) {
            procedure.setApprovedAt(Instant.now());
        }
        return procedureRepository.save(procedure);
    }

    private FloorPlan ensurePlan(User admin, Floor floor) {
        FloorPlan plan = planRepository.findFirstByFloorIdAndStatusOrderByVersionDesc(
                        floor.getId(), FloorPlanStatus.APPROVED)
                .orElseGet(FloorPlan::new);
        boolean isNew = plan.getId() == null;
        plan.setFloor(floor);
        plan.setUploadedBy(admin);
        if (isNew) {
            plan.setVersion(1);
            FloorPlanStorageService.StoredFile stored = storageService.storeBytes(
                    DEMO_PLAN_BYTES, "simulated-third-floor.png", "image/png", 800, 590);
            plan.setFileType(stored.fileType());
            plan.setContentType(stored.contentType());
            plan.setStorageKey(stored.storageKey());
            plan.setOriginalFilename(stored.originalFilename());
            plan.setFileSize(stored.fileSize());
            plan.setContentSha256(stored.sha256());
            plan.setCoordinateWidth(stored.coordinateWidth());
            plan.setCoordinateHeight(stored.coordinateHeight());
            plan.setUploadedAt(Instant.now());
        }
        plan.setLabel("SIMULATED Third Floor Navigation Plan");
        plan.setStatus(FloorPlanStatus.APPROVED);
        plan.setVerificationNotes(SIMULATED + "Graph nodes and edges are illustrative only.");
        plan.setApprovalNotes(SIMULATED + "Approved only for the simulated demo scenario.");
        plan.setApprovedBy(admin);
        plan.setActive(true);
        if (plan.getApprovedAt() == null) {
            plan.setApprovedAt(Instant.now());
        }
        return planRepository.save(plan);
    }

    private NavigationNode ensureNode(FloorPlan plan, String label, NavigationNodeType nodeType,
                                      double relativeX, double relativeY, boolean stepFree) {
        NavigationNode node = nodeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()).stream()
                .filter(candidate -> label.equals(candidate.getLabel()))
                .findFirst().orElseGet(NavigationNode::new);
        node.setFloorPlan(plan);
        node.setLabel(label);
        node.setNodeType(nodeType);
        node.setRelativeX(relativeX);
        node.setRelativeY(relativeY);
        boolean restricted = nodeType == NavigationNodeType.RESTRICTED_AREA;
        node.setTraversable(!restricted);
        node.setWheelchairAccessible(!restricted);
        node.setStepFree(stepFree && !restricted);
        node.setRequiresAssistance(nodeType == NavigationNodeType.REFUGE_AREA);
        node.setOrdinaryLift(false);
        node.setVerificationStatus(VerificationStatus.VERIFIED);
        node.setApprovalStatus(ApprovalStatus.APPROVED);
        node.setHazardStatus(HazardStatus.CLEAR);
        node.setDescription(SIMULATED + "Demo navigation node; verify on site before real use.");
        node.setVerifiedBy(null);
        node.setApprovedBy(null);
        if (node.getVerifiedAt() == null) {
            node.setVerifiedAt(Instant.now());
        }
        if (node.getApprovedAt() == null) {
            node.setApprovedAt(Instant.now());
        }
        return nodeRepository.save(node);
    }

    private NavigationEdge ensureEdge(FloorPlan plan, NavigationNode from, NavigationNode to,
                                      ConnectionType connectionType, boolean stepFree,
                                      boolean wheelchairAccessible) {
        NavigationEdge edge = edgeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()).stream()
                .filter(candidate -> sameNode(candidate.getFromNode(), from) && sameNode(candidate.getToNode(), to)
                        && connectionType == candidate.getConnectionType())
                .findFirst().orElseGet(NavigationEdge::new);
        edge.setFloorPlan(plan);
        edge.setFromNode(from);
        edge.setToNode(to);
        edge.setDistanceMeters(10.0);
        edge.setConnectionType(connectionType);
        edge.setBidirectional(true);
        edge.setWheelchairAccessible(wheelchairAccessible);
        edge.setStepFree(stepFree);
        edge.setRequiresAssistance(false);
        edge.setOrdinaryLift(connectionType == ConnectionType.LIFT);
        edge.setVerificationStatus(VerificationStatus.VERIFIED);
        edge.setApprovalStatus(ApprovalStatus.APPROVED);
        edge.setHazardStatus(HazardStatus.CLEAR);
        edge.setDescription(SIMULATED + "Demo navigation edge; verify on site before real use.");
        edge.setVerifiedBy(null);
        edge.setApprovedBy(null);
        if (edge.getVerifiedAt() == null) {
            edge.setVerifiedAt(Instant.now());
        }
        if (edge.getApprovedAt() == null) {
            edge.setApprovedAt(Instant.now());
        }
        return edgeRepository.save(edge);
    }

    private void ensureLocation(User admin, Building building, User user, Floor floor,
                                double relativeX, double relativeY) {
        BuildingOccupant occupant = occupantRepository.findByBuildingIdAndUserId(building.getId(), user.getId())
                .orElseThrow(() -> new IllegalStateException("Demo occupant is missing"));
        OccupantLocation location = locationRepository
                .findFirstByOccupantIdAndCurrentTrueOrderByCapturedAtDesc(occupant.getId())
                .orElseGet(OccupantLocation::new);
        location.setOccupant(occupant);
        location.setFloor(floor);
        location.setRelativeX(relativeX);
        location.setRelativeY(relativeY);
        location.setProvenance(LocationProvenance.MANUALLY_REPORTED);
        location.setSourceDetail("DEMO_DATA_INITIALIZER");
        location.setCurrent(true);
        location.setReportedBy(admin);
        location.setCapturedAt(Instant.now());
        locationRepository.save(location);
    }

    private void ensureHazard(User admin, Floor floor, NavigationEdge edge) {
        String description = SIMULATED + "Simulated fire blocking the third-floor entry corridor.";
        HazardEvent hazard = hazardRepository.findByFloorIdAndStatusOrderByReportedAtDesc(
                        floor.getId(), HazardStatus.KNOWN_HAZARD).stream()
                .filter(candidate -> description.equals(candidate.getDescription()))
                .findFirst().orElseGet(HazardEvent::new);
        hazard.setFloor(floor);
        hazard.setEdge(edge);
        hazard.setNode(null);
        hazard.setReportedBy(admin);
        hazard.setHazardType(HazardType.FIRE);
        hazard.setStatus(HazardStatus.KNOWN_HAZARD);
        hazard.setSource(SensorSource.SIMULATED_FIRE_ALARM);
        hazard.setSimulated(true);
        hazard.setDescription(description);
        hazard.setReportedAt(Instant.now());
        hazardRepository.save(hazard);
    }

    private boolean sameNode(NavigationNode candidate, NavigationNode expected) {
        return candidate != null && expected != null && expected.getId().equals(candidate.getId());
    }

    private static byte[] demoPlanBytes() {
        byte[] bytes = new byte[33];
        byte[] signature = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
        System.arraycopy(signature, 0, bytes, 0, signature.length);
        bytes[11] = 13;
        bytes[12] = 'I';
        bytes[13] = 'H';
        bytes[14] = 'D';
        bytes[15] = 'R';
        bytes[19] = 32;
        bytes[23] = 70;
        bytes[24] = 8;
        bytes[25] = 2;
        return bytes;
    }

    private String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
