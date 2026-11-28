package com.salamaaccess.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.salamaaccess.backend.dto.request.BuildingOccupantRequest;
import com.salamaaccess.backend.dto.request.BuildingRequest;
import com.salamaaccess.backend.dto.request.FloorRequest;
import com.salamaaccess.backend.dto.request.HazardRequest;
import com.salamaaccess.backend.dto.request.LoginRequest;
import com.salamaaccess.backend.dto.request.SimulatedFireRequest;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.BuildingOccupant;
import com.salamaaccess.backend.entity.EvacuationProcedure;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.NavigationEdge;
import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.entity.OccupantLocation;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.FloorPlanFileType;
import com.salamaaccess.backend.enums.FloorPlanStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.ProcedureStatus;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.enums.VerificationStatus;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.EvacuationProcedureRepository;
import com.salamaaccess.backend.repository.FloorPlanRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.IncidentUpdateRepository;
import com.salamaaccess.backend.repository.NavigationEdgeRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.repository.OccupantLocationRepository;
import com.salamaaccess.backend.repository.UserRepository;
import com.salamaaccess.backend.service.HashUtil;
import com.salamaaccess.backend.service.navigation.NavigationGraph;
import com.salamaaccess.backend.websocket.RealtimeNotificationPublisher;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Exercises the deterministic guidance workflow with the feature switch enabled. The default
 * test profile keeps guidance disabled so existing exact-count tests remain unchanged.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:salamaaccess-guidance;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "salamaaccess.guidance.enabled=true"
})
class GuidanceIntegrationTest {

    private static final String PASSWORD = "Password123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BuildingRepository buildingRepository;

    @Autowired
    private FloorRepository floorRepository;

    @Autowired
    private FloorPlanRepository planRepository;

    @Autowired
    private NavigationNodeRepository nodeRepository;

    @Autowired
    private NavigationEdgeRepository edgeRepository;

    @Autowired
    private EvacuationProcedureRepository procedureRepository;

    @Autowired
    private BuildingOccupantRepository occupantRepository;

    @Autowired
    private OccupantLocationRepository locationRepository;

    @Autowired
    private IncidentUpdateRepository incidentUpdateRepository;

    @MockBean
    private RealtimeNotificationPublisher realtimeNotificationPublisher;

    @Test
    void simulatedFireCreatesGuidanceThenHazardRecalculatesAndAuditsWithoutTimelineWrites() throws Exception {
        User admin = createUser(Role.ADMIN, uniqueEmail("guidance-admin"));
        User occupantUser = createUser(Role.INDIVIDUAL, uniqueEmail("guidance-occupant"));
        String adminToken = login(admin.getEmail(), PASSWORD);
        String occupantToken = login(occupantUser.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken);
        long floorId = createFloor(adminToken, buildingId);
        Building building = buildingRepository.findById(buildingId).orElseThrow();
        Floor floor = floorRepository.findById(floorId).orElseThrow();

        mockMvc.perform(post("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(occupantToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new BuildingOccupantRequest(floorId, "Room 3.14", 0.2, 0.2))))
                .andExpect(status().isCreated());
        BuildingOccupant occupant = occupantRepository.findByBuildingIdAndUserId(buildingId, occupantUser.getId())
                .orElseThrow();

        EvacuationProcedure procedure = approvedProcedure(building, admin);
        FloorPlan plan = approvedPlan(floor, admin, procedure);
        NavigationNode start = node(plan, "Room 3.14", NavigationNodeType.CORRIDOR, 0.2, 0.2);
        NavigationNode exit = node(plan, "Access exit", NavigationNodeType.EMERGENCY_EXIT, 0.8, 0.8);
        NavigationEdge edge = edge(plan, start, exit);
        plan.setApprovedGraphSha256(HashUtil.sha256(
                NavigationGraph.of(plan.getId(),
                        nodeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId()),
                        edgeRepository.findByFloorPlanIdOrderByIdAsc(plan.getId())).canonicalHash()
                        + "|" + procedure.getContentSha256()));
        planRepository.save(plan);
        currentLocation(occupant, floor, start, admin);

        MvcResult activation = mockMvc.perform(post("/api/v1/emergencies/simulated-fire")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new SimulatedFireRequest(
                                buildingId, floorId, "SIMULATED third-floor fire",
                                "SIMULATED fire drill for the guidance integration test", SeverityLevel.HIGH))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.activationSource").value("SIMULATED_FIRE_ALARM"))
                .andExpect(jsonPath("$.simulationLabel").value(
                        "SIMULATED - fire alarm activation for demonstration, not real detection."))
                .andExpect(jsonPath("$.guidanceSessions.length()").value(1))
                .andExpect(jsonPath("$.guidanceSessions[0].outcome").value("EVACUATE_INDEPENDENTLY"))
                .andExpect(jsonPath("$.guidanceSessions[0].status").value("ACTIVE"))
                .andExpect(jsonPath("$.guidanceSessions[0].ruleId").value("R40_ACCESSIBLE_ROUTE"))
                .andExpect(jsonPath("$.guidanceSessions[0].activeRoute.id").isNumber())
                .andExpect(jsonPath("$.guidanceSessions[0].activeRoute.steps.length()").value(1))
                .andReturn();
        JsonNode activationBody = objectMapper.readTree(activation.getResponse().getContentAsString());
        long incidentId = activationBody.path("incident").path("id").asLong();
        long sessionId = activationBody.path("guidanceSessions").path(0).path("id").asLong();

        mockMvc.perform(get("/api/v1/emergencies/{id}/updates", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        assertThat(incidentUpdateRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)).hasSize(2);

        mockMvc.perform(post("/api/v1/admin/hazards")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new HazardRequest(
                                incidentId, floorId, null, edge.getId(), HazardType.FIRE,
                                "SIMULATED hazard blocking the only third-floor corridor"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("KNOWN_HAZARD"));

        mockMvc.perform(get("/api/v1/guidance/sessions/{id}", sessionId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ESCALATED"))
                .andExpect(jsonPath("$.outcome").value("HUMAN_RESPONSE_REQUIRED"))
                .andExpect(jsonPath("$.ruleId").value("R50_NO_SAFE_ROUTE"))
                .andExpect(jsonPath("$.assistanceRequestId").isNumber());

        mockMvc.perform(get("/api/v1/guidance/sessions/{id}/audit", sessionId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].triggeredBy").value("ACTIVATION"))
                .andExpect(jsonPath("$[0].ruleId").value("R40_ACCESSIBLE_ROUTE"))
                .andExpect(jsonPath("$[0].routeSha256").isNotEmpty())
                .andExpect(jsonPath("$[1].triggeredBy").value("HAZARD_ACTIVATED"))
                .andExpect(jsonPath("$[1].ruleId").value("R50_NO_SAFE_ROUTE"))
                .andExpect(jsonPath("$[1].routeSha256").isEmpty());

        mockMvc.perform(get("/api/v1/emergencies/{id}/updates", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        assertThat(incidentUpdateRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)).hasSize(2);
    }

    private User createUser(Role role, String email) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        user.setFirstName("Guidance");
        user.setLastName(role.name().charAt(0) + role.name().substring(1).toLowerCase());
        user.setRole(role);
        user.setEnabled(true);
        return userRepository.save(user);
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("token").asText();
    }

    private long createBuilding(String token) throws Exception {
        BuildingRequest request = new BuildingRequest(
                "Guidance Hall " + UUID.randomUUID(),
                "10 Test Street",
                "Test City",
                null, null, null, null, null, null, null
        );
        MvcResult result = mockMvc.perform(post("/api/v1/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("id").asLong();
    }

    private long createFloor(String token, long buildingId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/buildings/{id}/floors", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new FloorRequest(3, "Level 3", 2, null, null))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("id").asLong();
    }

    private EvacuationProcedure approvedProcedure(Building building, User admin) {
        EvacuationProcedure procedure = new EvacuationProcedure();
        procedure.setBuilding(building);
        procedure.setIncidentType(IncidentType.FIRE);
        procedure.setStatus(ProcedureStatus.APPROVED);
        procedure.setVersion(1);
        procedure.setEvacuationAllowed(true);
        procedure.setApprovedInstructions("SIMULATED: follow the verified corridor to the accessible exit.");
        procedure.setContentSha256(HashUtil.sha256("guidance-integration-procedure"));
        procedure.setApprovedBy(admin);
        procedure.setApprovedAt(Instant.now());
        return procedureRepository.save(procedure);
    }

    private FloorPlan approvedPlan(Floor floor, User admin, EvacuationProcedure procedure) {
        FloorPlan plan = new FloorPlan();
        plan.setFloor(floor);
        plan.setUploadedBy(admin);
        plan.setApprovedBy(admin);
        plan.setVersion(1);
        plan.setLabel("SIMULATED Third Floor Guidance Plan");
        plan.setFileType(FloorPlanFileType.PNG);
        plan.setContentType("image/png");
        plan.setStorageKey("guidance-test-" + UUID.randomUUID() + ".png");
        plan.setOriginalFilename("guidance-test.png");
        plan.setFileSize(1);
        plan.setCoordinateWidth(800);
        plan.setCoordinateHeight(590);
        plan.setContentSha256(HashUtil.sha256("guidance-integration-plan"));
        plan.setStatus(FloorPlanStatus.APPROVED);
        plan.setActive(true);
        plan.setUploadedAt(Instant.now());
        plan.setApprovedAt(Instant.now());
        return planRepository.save(plan);
    }

    private NavigationNode node(FloorPlan plan, String label, NavigationNodeType type,
                                double relativeX, double relativeY) {
        NavigationNode node = new NavigationNode();
        node.setFloorPlan(plan);
        node.setLabel(label);
        node.setNodeType(type);
        node.setRelativeX(relativeX);
        node.setRelativeY(relativeY);
        node.setTraversable(true);
        node.setWheelchairAccessible(true);
        node.setStepFree(true);
        node.setRequiresAssistance(false);
        node.setOrdinaryLift(false);
        node.setVerificationStatus(VerificationStatus.VERIFIED);
        node.setApprovalStatus(ApprovalStatus.APPROVED);
        node.setHazardStatus(HazardStatus.CLEAR);
        node.setVerifiedAt(Instant.now());
        node.setApprovedAt(Instant.now());
        return nodeRepository.save(node);
    }

    private NavigationEdge edge(FloorPlan plan, NavigationNode from, NavigationNode to) {
        NavigationEdge edge = new NavigationEdge();
        edge.setFloorPlan(plan);
        edge.setFromNode(from);
        edge.setToNode(to);
        edge.setDistanceMeters(10.0);
        edge.setConnectionType(ConnectionType.CORRIDOR);
        edge.setBidirectional(true);
        edge.setWheelchairAccessible(true);
        edge.setStepFree(true);
        edge.setRequiresAssistance(false);
        edge.setOrdinaryLift(false);
        edge.setVerificationStatus(VerificationStatus.VERIFIED);
        edge.setApprovalStatus(ApprovalStatus.APPROVED);
        edge.setHazardStatus(HazardStatus.CLEAR);
        edge.setVerifiedAt(Instant.now());
        edge.setApprovedAt(Instant.now());
        return edgeRepository.save(edge);
    }

    private void currentLocation(BuildingOccupant occupant, Floor floor, NavigationNode node, User admin) {
        OccupantLocation location = new OccupantLocation();
        location.setOccupant(occupant);
        location.setFloor(floor);
        location.setNode(node);
        location.setRelativeX(node.getRelativeX());
        location.setRelativeY(node.getRelativeY());
        location.setProvenance(LocationProvenance.MANUALLY_REPORTED);
        location.setSourceDetail("GUIDANCE_INTEGRATION_TEST");
        location.setCurrent(true);
        location.setReportedBy(admin);
        location.setCapturedAt(Instant.now());
        locationRepository.save(location);
    }

    private String json(Object value) throws Exception {
        return objectMapper.writeValueAsString(value);
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private String uniqueEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID() + "@salamaaccess.test";
    }
}
