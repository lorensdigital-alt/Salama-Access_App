package com.salamaaccess.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.salamaaccess.backend.dto.request.AccessibilityProfileRequest;
import com.salamaaccess.backend.dto.request.AssistanceNotesUpdateRequest;
import com.salamaaccess.backend.dto.request.AssistanceRequestCreateRequest;
import com.salamaaccess.backend.dto.request.AssistanceStatusUpdateRequest;
import com.salamaaccess.backend.dto.request.BuildingOccupantRequest;
import com.salamaaccess.backend.dto.request.BuildingRequest;
import com.salamaaccess.backend.dto.request.EmergencyActivationRequest;
import com.salamaaccess.backend.dto.request.EvacuationPointRequest;
import com.salamaaccess.backend.dto.request.FloorRequest;
import com.salamaaccess.backend.dto.request.IncidentUpdateRequest;
import com.salamaaccess.backend.dto.request.LoginRequest;
import com.salamaaccess.backend.dto.request.RegisterRequest;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.enums.EvacuationPointType;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.PriorityLevel;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.enums.UpdateType;
import com.salamaaccess.backend.repository.UserRepository;
import com.salamaaccess.backend.repository.AccessibilityProfileRepository;
import com.salamaaccess.backend.websocket.RealtimeEvent;
import com.salamaaccess.backend.websocket.RealtimeEventType;
import com.salamaaccess.backend.websocket.RealtimeNotificationPublisher;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SalamaAccessApiIntegrationTest {

    private static final String PASSWORD = "Password123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AccessibilityProfileRepository accessibilityProfileRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockBean
    private RealtimeNotificationPublisher realtimeNotificationPublisher;

    @Test
    void registrationLoginAndCurrentUser() throws Exception {
        String email = uniqueEmail("individual");
        RegisterRequest register = new RegisterRequest(email, PASSWORD, "Ada", "Individual", "555-0100");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(register)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.role").value("INDIVIDUAL"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());

        String token = login(email, PASSWORD);

        mockMvc.perform(get("/api/v1/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        mockMvc.perform(get("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void individualCannotAccessAdminOrResponderEndpoints() throws Exception {
        User individual = createUser(Role.INDIVIDUAL, uniqueEmail("blocked"));
        String token = login(individual.getEmail(), PASSWORD);

        BuildingRequest building = new BuildingRequest(
                "Blocked Building " + UUID.randomUUID(),
                "1 Main Street",
                "Test City",
                null, null, null, null, null, null, null
        );

        mockMvc.perform(post("/api/v1/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(building)))
                .andExpect(status().isForbidden());

        EmergencyActivationRequest emergency = new EmergencyActivationRequest(
                1L, null, "Blocked emergency", null, IncidentType.FIRE, SeverityLevel.HIGH
        );

        mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(emergency)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/assistance-requests/pending")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/accessibility-profiles")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk());
    }

    @Test
    void accessibilityProfileCrud() throws Exception {
        User individual = createUser(Role.INDIVIDUAL, uniqueEmail("profile"));
        String token = login(individual.getEmail(), PASSWORD);

        AccessibilityProfileRequest create = new AccessibilityProfileRequest(
                "Uses a wheelchair",
                "Prefers written instructions",
                "en",
                "Jordan Contact",
                "555-0199",
                true,
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.VISUAL_ALERTS,
                        AccessibilityRequirement.SIMPLIFIED_INSTRUCTIONS)
        );

        mockMvc.perform(post("/api/v1/accessibility-profiles")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(create)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.requiresDesignatedAssistant").value(true))
                .andExpect(jsonPath("$.emergencyContactName").value("Jordan Contact"));

        mockMvc.perform(get("/api/v1/accessibility-profiles/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredLanguage").value("en"));

        AccessibilityProfileRequest update = new AccessibilityProfileRequest(
                "Uses a power wheelchair",
                "Uses an augmentative communication device",
                "en",
                "Jordan Contact",
                "555-0199",
                true,
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.AUDIO_INSTRUCTIONS,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE)
        );

        mockMvc.perform(put("/api/v1/accessibility-profiles/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(update)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobilityNotes").value("Uses a power wheelchair"));

        mockMvc.perform(post("/api/v1/accessibility-profiles")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(create)))
                .andExpect(status().isConflict());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/v1/accessibility-profiles/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isNoContent());

        assertThat(accessibilityProfileRepository.findByUserId(individual.getId())).isEmpty();

        mockMvc.perform(get("/api/v1/accessibility-profiles/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminCanCreateBuildingFloorAndEvacuationPoint() throws Exception {
        User admin = createUser(Role.ADMIN, uniqueEmail("admin-building"));
        String token = login(admin.getEmail(), PASSWORD);
        String buildingName = "Harbor Hall " + UUID.randomUUID();

        long buildingId = createBuilding(token, buildingName);
        long floorId = createFloor(token, buildingId, 1);
        long pointId = createEvacuationPoint(token, buildingId, floorId);

        mockMvc.perform(get("/api/v1/buildings/{id}", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.building.name").value(buildingName))
                .andExpect(jsonPath("$.building.evacuationInformation").value("Use the north stairwell"))
                .andExpect(jsonPath("$.floors.length()").value(1))
                .andExpect(jsonPath("$.floors[0].floorPlanReference").value("plans/harbor-level-1.pdf"))
                .andExpect(jsonPath("$.evacuationPoints.length()").value(1))
                .andExpect(jsonPath("$.evacuationPoints[0].id").value(pointId))
                .andExpect(jsonPath("$.evacuationPoints[0].pointType").value("ACCESSIBLE_EXIT"));

        mockMvc.perform(get("/api/v1/buildings/{id}/floors", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        FloorRequest duplicateFloor = new FloorRequest(1, "Duplicate", 1, null, null);
        mockMvc.perform(post("/api/v1/buildings/{id}/floors", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(duplicateFloor)))
                .andExpect(status().isConflict());
    }

    @Test
    void emergencyAssistanceAndResponderWorkflow() throws Exception {
        User admin = createUser(Role.ADMIN, uniqueEmail("admin-flow"));
        User responder = createUser(Role.RESPONDER, uniqueEmail("responder-flow"));
        User individual = createUser(Role.INDIVIDUAL, uniqueEmail("individual-flow"));
        User otherIndividual = createUser(Role.INDIVIDUAL, uniqueEmail("other-individual"));

        String adminToken = login(admin.getEmail(), PASSWORD);
        String responderToken = login(responder.getEmail(), PASSWORD);
        String individualToken = login(individual.getEmail(), PASSWORD);
        String otherToken = login(otherIndividual.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken, "Response Tower " + UUID.randomUUID());
        long floorId = createFloor(adminToken, buildingId, 2);
        long pointId = createEvacuationPoint(adminToken, buildingId, floorId);

        EmergencyActivationRequest activation = new EmergencyActivationRequest(
                buildingId,
                floorId,
                "Smoke on level 2",
                "Smoke reported near the east stairwell",
                IncidentType.FIRE,
                SeverityLevel.HIGH
        );

        MvcResult activationResult = mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(activation)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.incidentType").value("FIRE"))
                .andReturn();
        long incidentId = readId(activationResult);

        AssistanceRequestCreateRequest assistance = new AssistanceRequestCreateRequest(
                floorId,
                pointId,
                PriorityLevel.IMMEDIATE,
                "Outside room 204",
                "Wheelchair user needs evacuation assistance",
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE)
        );

        MvcResult assistanceResult = mockMvc.perform(post("/api/v1/emergencies/{id}/assistance-requests", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(assistance)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.priority").value("IMMEDIATE"))
                .andExpect(jsonPath("$.requesterId").value(individual.getId()))
                .andReturn();
        long requestId = readId(assistanceResult);

        MvcResult pendingResult = mockMvc.perform(get("/api/v1/assistance-requests/pending")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(containsId(pendingResult, requestId)).isTrue();

        mockMvc.perform(get("/api/v1/assistance-requests")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(requestId));

        mockMvc.perform(get("/api/v1/assistance-requests")
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/acknowledge", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACKNOWLEDGED"))
                .andExpect(jsonPath("$.assignedResponderId").value(responder.getId()))
                .andExpect(jsonPath("$.acknowledgedAt").isNotEmpty());

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_IN_PROGRESS"))
                .andExpect(jsonPath("$.assistanceStartedAt").isNotEmpty());

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_CONFIRMED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_CONFIRMED"))
                .andExpect(jsonPath("$.confirmedAt").isNotEmpty())
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        mockMvc.perform(post("/api/v1/emergencies/{id}/updates", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new IncidentUpdateRequest(UpdateType.OPERATIONAL, "Refuge area is staffed"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.message").value("Refuge area is staffed"));

        mockMvc.perform(patch("/api/v1/emergencies/{id}/resolve", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/emergencies/{id}", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incident.status").value("RESOLVED"))
                .andExpect(jsonPath("$.updates.length()").value(8));

        MvcResult activeResult = mockMvc.perform(get("/api/v1/emergencies/active")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(containsId(activeResult, incidentId)).isFalse();

        MvcResult historyResult = mockMvc.perform(get("/api/v1/emergencies")
                        .param("status", "RESOLVED")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(containsId(historyResult, incidentId)).isTrue();

        mockMvc.perform(get("/api/v1/assistance-requests/{id}", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_CONFIRMED"));

        mockMvc.perform(get("/api/v1/assistance-requests/{id}", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherToken)))
                .andExpect(status().isForbidden());
    }

    @Test
    void buildingOccupancyAndOccupantVisibility() throws Exception {
        User admin = createUser(Role.ADMIN, uniqueEmail("admin-occupancy"));
        User responder = createUser(Role.RESPONDER, uniqueEmail("responder-occupancy"));
        User individual = createUser(Role.INDIVIDUAL, uniqueEmail("occupant"));

        String adminToken = login(admin.getEmail(), PASSWORD);
        String responderToken = login(responder.getEmail(), PASSWORD);
        String individualToken = login(individual.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken, "Occupancy House " + UUID.randomUUID());

        mockMvc.perform(post("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unitLabel\":\"Apt 4B\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(individual.getId()))
                .andExpect(jsonPath("$.unitLabel").value("Apt 4B"));

        mockMvc.perform(post("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/users/me/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(buildingId));

        mockMvc.perform(get("/api/v1/buildings/{id}/occupants", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].userId").value(individual.getId()))
                .andExpect(jsonPath("$[0].unitLabel").value("Apt 4B"));

        mockMvc.perform(get("/api/v1/buildings/{id}/occupants", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/users/me/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void validationAuthenticationAndErrorHandling() throws Exception {
        RegisterRequest invalid = new RegisterRequest("not-an-email", "short", "", "", null);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.violations").isArray())
                .andExpect(jsonPath("$.violations").isNotEmpty());

        String email = uniqueEmail("duplicate");
        RegisterRequest valid = new RegisterRequest(email, PASSWORD, "Grace", "Hopper", null);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(valid)))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(valid)))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new LoginRequest(email, "WrongPassword123!"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        mockMvc.perform(get("/api/v1/buildings"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/does-not-exist"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed request body"));
    }

    @Test
    void activationAutoIdentifiesAffectedFloorOccupantsAndPublishesPersistedEvents() throws Exception {
        User admin = createNamedUser(Role.ADMIN, "Ada", "Admin");
        User responder = createNamedUser(Role.RESPONDER, "Rina", "Responder");
        User wheelchairUser = createNamedUser(Role.INDIVIDUAL, "Amina", "Otieno");
        User visualUser = createNamedUser(Role.INDIVIDUAL, "Brian", "Kimani");
        User audioUser = createNamedUser(Role.INDIVIDUAL, "Chloe", "Mwangi");
        User noNeedsUser = createNamedUser(Role.INDIVIDUAL, "Noah", "NoNeeds");
        User otherFloorUser = createNamedUser(Role.INDIVIDUAL, "Owen", "OtherFloor");

        String adminToken = login(admin.getEmail(), PASSWORD);
        String responderToken = login(responder.getEmail(), PASSWORD);
        String wheelchairToken = login(wheelchairUser.getEmail(), PASSWORD);
        String visualToken = login(visualUser.getEmail(), PASSWORD);
        String audioToken = login(audioUser.getEmail(), PASSWORD);
        String noNeedsToken = login(noNeedsUser.getEmail(), PASSWORD);
        String otherFloorToken = login(otherFloorUser.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken, "Zetech Demo Hall " + UUID.randomUUID());
        long thirdFloorId = createFloor(adminToken, buildingId, 3);
        long firstFloorId = createFloor(adminToken, buildingId, 1);

        createProfile(wheelchairToken,
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.MOBILITY_ASSISTANCE,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE),
                true);
        createProfile(visualToken, Set.of(AccessibilityRequirement.VISUAL_ALERTS), false);
        createProfile(audioToken, Set.of(AccessibilityRequirement.AUDIO_INSTRUCTIONS), false);
        createProfile(otherFloorToken, Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE), false);

        registerOccupant(wheelchairToken, buildingId, thirdFloorId, "SIMULATED Room 3.14", 240.0, 180.0);
        registerOccupant(visualToken, buildingId, thirdFloorId, "SIMULATED Room 3.08", 430.0, 260.0);
        registerOccupant(audioToken, buildingId, thirdFloorId, "SIMULATED Room 3.21", 560.0, 420.0);
        registerOccupant(noNeedsToken, buildingId, thirdFloorId, "Room 3.30", null, null);
        registerOccupant(otherFloorToken, buildingId, firstFloorId, "Room 1.02", 100.0, 100.0);

        mockMvc.perform(get("/api/v1/buildings/{id}/floors", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].floorNumber").value(1))
                .andExpect(jsonPath("$[1].floorNumber").value(3));

        EmergencyActivationRequest activation = new EmergencyActivationRequest(
                buildingId,
                thirdFloorId,
                "Fire on third floor",
                "SIMULATED fire scenario for TechSavanna Hack 1.0",
                IncidentType.FIRE,
                SeverityLevel.CRITICAL
        );
        MvcResult activationResult = mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(activation)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.floorId").value(thirdFloorId))
                .andReturn();
        long incidentId = readId(activationResult);

        MvcResult summaryResult = mockMvc.perform(get("/api/v1/emergencies/{id}/summary", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.floorLabel").value("Level 3"))
                .andExpect(jsonPath("$.registeredOccupants").value(4))
                .andExpect(jsonPath("$.occupantsRequiringAssistance").value(3))
                .andExpect(jsonPath("$.requestsGenerated").value(3))
                .andExpect(jsonPath("$.requestsAcknowledged").value(0))
                .andExpect(jsonPath("$.requestsCompleted").value(0))
                .andExpect(jsonPath("$.requestsOutstanding").value(3))
                .andExpect(jsonPath("$.requestsCancelled").value(0))
                .andExpect(jsonPath("$.occupants.length()").value(4))
                .andExpect(jsonPath("$.requests.length()").value(3))
                .andReturn();
        JsonNode summary = body(summaryResult);
        JsonNode requests = summary.path("requests");
        JsonNode occupants = summary.path("occupants");

        JsonNode wheelchairRequest = requestFor(requests, wheelchairUser.getId());
        JsonNode visualRequest = requestFor(requests, visualUser.getId());
        JsonNode audioRequest = requestFor(requests, audioUser.getId());
        assertThat(wheelchairRequest).isNotNull();
        assertThat(visualRequest).isNotNull();
        assertThat(audioRequest).isNotNull();
        assertThat(wheelchairRequest.path("autoGenerated").asBoolean()).isTrue();
        assertThat(wheelchairRequest.path("priority").asText()).isEqualTo("IMMEDIATE");
        assertThat(wheelchairRequest.path("requirements").size()).isEqualTo(3);
        assertThat(wheelchairRequest.path("floorLabel").asText()).isEqualTo("Level 3");
        assertThat(wheelchairRequest.path("locationNote").asText()).isEqualTo("SIMULATED Room 3.14");
        assertThat(wheelchairRequest.path("createdAt").asText()).isNotEmpty();
        assertThat(visualRequest.path("priority").asText()).isEqualTo("URGENT");
        assertThat(audioRequest.path("priority").asText()).isEqualTo("URGENT");
        assertThat(requestFor(requests, noNeedsUser.getId())).isNull();
        assertThat(requestFor(requests, otherFloorUser.getId())).isNull();

        JsonNode wheelchairOccupant = occupantFor(occupants, wheelchairUser.getId());
        assertThat(wheelchairOccupant).isNotNull();
        assertThat(wheelchairOccupant.path("mapX").asDouble()).isEqualTo(240.0);
        assertThat(wheelchairOccupant.path("mapY").asDouble()).isEqualTo(180.0);
        assertThat(wheelchairOccupant.path("assistanceRequestId").asLong())
                .isEqualTo(wheelchairRequest.path("id").asLong());
        assertThat(wheelchairOccupant.path("assistanceStatus").asText()).isEqualTo("PENDING");
        assertThat(wheelchairOccupant.path("autoGenerated").asBoolean()).isTrue();
        assertThat(occupantFor(occupants, otherFloorUser.getId())).isNull();
        assertThat(occupantFor(occupants, noNeedsUser.getId())).isNotNull();

        MvcResult updatesResult = mockMvc.perform(get("/api/v1/emergencies/{id}/updates", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5))
                .andReturn();
        String timeline = body(updatesResult).toString();
        assertThat(timeline)
                .contains("General emergency notification issued for")
                .contains("Level 3")
                .contains("Individual assistance request #")
                .contains("Auto-identification generated 3 individual assistance requests");

        List<RealtimeEvent> activationEvents = captureRealtimeEvents();
        assertThat(activationEvents).hasSize(4);
        assertThat(activationEvents).extracting(RealtimeEvent::eventType)
                .containsExactlyInAnyOrder(
                        RealtimeEventType.INCIDENT_ACTIVATED,
                        RealtimeEventType.ASSISTANCE_REQUEST_CREATED,
                        RealtimeEventType.ASSISTANCE_REQUEST_CREATED,
                        RealtimeEventType.ASSISTANCE_REQUEST_CREATED);
        assertThat(activationEvents.stream()
                .filter(event -> event.eventType() == RealtimeEventType.ASSISTANCE_REQUEST_CREATED)
                .map(RealtimeEvent::requestId))
                .containsExactlyInAnyOrder(
                        wheelchairRequest.path("id").asLong(),
                        visualRequest.path("id").asLong(),
                        audioRequest.path("id").asLong());
        assertThat(activationEvents).allSatisfy(event -> {
            assertThat(event.eventId()).isNotEmpty();
            assertThat(event.incidentId()).isEqualTo(incidentId);
            assertThat(event.buildingId()).isEqualTo(buildingId);
            assertThat(event.floorLabel()).isEqualTo("Level 3");
        });

        AssistanceRequestCreateRequest duplicate = new AssistanceRequestCreateRequest(
                thirdFloorId,
                null,
                PriorityLevel.URGENT,
                "Duplicate request",
                "Already auto-generated",
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)
        );
        mockMvc.perform(post("/api/v1/emergencies/{id}/assistance-requests", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(wheelchairToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(duplicate)))
                .andExpect(status().isConflict());

        AssistanceRequestCreateRequest sos = new AssistanceRequestCreateRequest(
                thirdFloorId,
                null,
                PriorityLevel.URGENT,
                "Room 3.30",
                "Occupant requested help directly",
                Set.of(AccessibilityRequirement.VISUAL_ALERTS)
        );
        MvcResult sosResult = mockMvc.perform(post("/api/v1/emergencies/{id}/assistance-requests", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(noNeedsToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(sos)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.autoGenerated").value(false))
                .andExpect(jsonPath("$.requesterId").value(noNeedsUser.getId()))
                .andReturn();
        long sosId = readId(sosResult);

        MvcResult updatedSummaryResult = mockMvc.perform(get("/api/v1/emergencies/{id}/summary", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requests.length()").value(4))
                .andExpect(jsonPath("$.requestsOutstanding").value(4))
                .andReturn();
        JsonNode updatedRequests = body(updatedSummaryResult).path("requests");
        assertThat(requestFor(updatedRequests, noNeedsUser.getId()).path("id").asLong()).isEqualTo(sosId);
        assertThat(requestFor(updatedRequests, noNeedsUser.getId()).path("autoGenerated").asBoolean()).isFalse();
    }

    @Test
    void responderWorkflowPersistsNotesTimelineTimestampsAndSummaryWithAuthorization() throws Exception {
        User admin = createNamedUser(Role.ADMIN, "Grace", "Admin");
        User responder = createNamedUser(Role.RESPONDER, "Rina", "Responder");
        User otherResponder = createNamedUser(Role.RESPONDER, "Omar", "OtherResponder");
        User individual = createNamedUser(Role.INDIVIDUAL, "Amina", "Otieno");
        User stranger = createNamedUser(Role.INDIVIDUAL, "Stranger", "Person");

        String adminToken = login(admin.getEmail(), PASSWORD);
        String responderToken = login(responder.getEmail(), PASSWORD);
        String otherResponderToken = login(otherResponder.getEmail(), PASSWORD);
        String individualToken = login(individual.getEmail(), PASSWORD);
        String strangerToken = login(stranger.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken, "Workflow Tower " + UUID.randomUUID());
        long floorId = createFloor(adminToken, buildingId, 3);
        createProfile(individualToken,
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE),
                true);
        registerOccupant(individualToken, buildingId, floorId, "SIMULATED Room 3.14", 240.0, 180.0);

        MvcResult activationResult = mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new EmergencyActivationRequest(
                                buildingId, floorId, "Fire on third floor", "SIMULATED workflow",
                                IncidentType.FIRE, SeverityLevel.HIGH))))
                .andExpect(status().isCreated())
                .andReturn();
        long incidentId = readId(activationResult);

        MvcResult initialSummaryResult = mockMvc.perform(get("/api/v1/emergencies/{id}/summary", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requests.length()").value(1))
                .andReturn();
        long requestId = body(initialSummaryResult).path("requests").path(0).path("id").asLong();

        mockMvc.perform(get("/api/v1/emergencies/{id}/summary", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/notes", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceNotesUpdateRequest("Not allowed"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/acknowledge", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(strangerToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS))))
                .andExpect(status().isConflict());

        MvcResult acknowledgedResult = mockMvc.perform(patch("/api/v1/assistance-requests/{id}/acknowledge", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACKNOWLEDGED"))
                .andExpect(jsonPath("$.assignedResponderId").value(responder.getId()))
                .andExpect(jsonPath("$.acknowledgedAt").isNotEmpty())
                .andReturn();

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherResponderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS))))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/notes", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherResponderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceNotesUpdateRequest("Not the assigned responder"))))
                .andExpect(status().isForbidden());

        MvcResult startedResult = mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_IN_PROGRESS"))
                .andExpect(jsonPath("$.assistanceStartedAt").isNotEmpty())
                .andReturn();

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/notes", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceNotesUpdateRequest(""))))
                .andExpect(status().isBadRequest());

        String note = "Person located at SIMULATED Room 3.14; visual confirmation pending.";
        MvcResult notesResult = mockMvc.perform(patch("/api/v1/assistance-requests/{id}/notes", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceNotesUpdateRequest(note))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notes").value(note))
                .andReturn();

        MvcResult confirmedResult = mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_CONFIRMED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_CONFIRMED"))
                .andExpect(jsonPath("$.confirmedAt").isNotEmpty())
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty())
                .andReturn();

        mockMvc.perform(patch("/api/v1/assistance-requests/{id}/status", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new AssistanceStatusUpdateRequest(AssistanceStatus.CANCELLED))))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/v1/emergencies/{id}/resolve", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        JsonNode acknowledged = body(acknowledgedResult);
        JsonNode started = body(startedResult);
        JsonNode confirmed = body(confirmedResult);
        assertThat(body(notesResult).path("notes").asText()).isEqualTo(note);
        assertThat(java.time.Instant.parse(acknowledged.path("acknowledgedAt").asText()))
                .isBeforeOrEqualTo(java.time.Instant.parse(started.path("assistanceStartedAt").asText()));
        assertThat(java.time.Instant.parse(started.path("assistanceStartedAt").asText()))
                .isBeforeOrEqualTo(java.time.Instant.parse(confirmed.path("confirmedAt").asText()));

        MvcResult finalSummaryResult = mockMvc.perform(get("/api/v1/emergencies/{id}/summary", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.endedAt").isNotEmpty())
                .andExpect(jsonPath("$.registeredOccupants").value(1))
                .andExpect(jsonPath("$.occupantsRequiringAssistance").value(1))
                .andExpect(jsonPath("$.requestsGenerated").value(1))
                .andExpect(jsonPath("$.requestsAcknowledged").value(1))
                .andExpect(jsonPath("$.requestsCompleted").value(1))
                .andExpect(jsonPath("$.requestsOutstanding").value(0))
                .andExpect(jsonPath("$.requestsCancelled").value(0))
                .andReturn();
        assertThat(body(finalSummaryResult).path("durationSeconds").asLong()).isGreaterThanOrEqualTo(0);

        MvcResult finalUpdatesResult = mockMvc.perform(get("/api/v1/emergencies/{id}/updates", incidentId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(8))
                .andReturn();
        String timeline = body(finalUpdatesResult).toString();
        assertThat(timeline)
                .contains("General emergency notification issued for")
                .contains("Auto-identification generated 1 individual assistance request")
                .contains("changed to ACKNOWLEDGED")
                .contains("changed to ASSISTANCE IN PROGRESS")
                .contains("changed to ASSISTANCE CONFIRMED")
                .contains("Assistance note for request #" + requestId)
                .contains(note)
                .contains("Emergency resolved");

        mockMvc.perform(get("/api/v1/assistance-requests/{id}", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSISTANCE_CONFIRMED"));
        mockMvc.perform(get("/api/v1/assistance-requests/{id}", requestId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(strangerToken)))
                .andExpect(status().isForbidden());

        List<RealtimeEvent> events = captureRealtimeEvents();
        assertThat(events.stream().filter(event -> event.eventType() == RealtimeEventType.INCIDENT_ACTIVATED)).hasSize(1);
        assertThat(events.stream().filter(event -> event.eventType() == RealtimeEventType.ASSISTANCE_REQUEST_CREATED)).hasSize(1);
        assertThat(events.stream().filter(event -> event.eventType() == RealtimeEventType.ASSISTANCE_STATUS_CHANGED)).hasSize(3);
        assertThat(events.stream().filter(event -> event.eventType() == RealtimeEventType.ASSISTANCE_NOTES_ADDED)).hasSize(1);
        assertThat(events.stream().filter(event -> event.eventType() == RealtimeEventType.INCIDENT_RESOLVED)).hasSize(1);
        assertThat(events.stream()
                .filter(event -> event.eventType() == RealtimeEventType.ASSISTANCE_STATUS_CHANGED
                        || event.eventType() == RealtimeEventType.ASSISTANCE_NOTES_ADDED)
                .map(RealtimeEvent::requestId))
                .containsOnly(requestId);
    }

    @Test
    void activationValidationRejectsInvalidDataWithoutPublishingEvents() throws Exception {
        User admin = createNamedUser(Role.ADMIN, "Validation", "Admin");
        User responder = createNamedUser(Role.RESPONDER, "Validation", "Responder");
        User individual = createNamedUser(Role.INDIVIDUAL, "Validation", "Individual");

        String adminToken = login(admin.getEmail(), PASSWORD);
        String responderToken = login(responder.getEmail(), PASSWORD);
        String individualToken = login(individual.getEmail(), PASSWORD);

        long buildingId = createBuilding(adminToken, "Validation Hall " + UUID.randomUUID());
        long floorId = createFloor(adminToken, buildingId, 3);
        long otherBuildingId = createBuilding(adminToken, "Other Hall " + UUID.randomUUID());
        long otherFloorId = createFloor(adminToken, otherBuildingId, 9);

        mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new EmergencyActivationRequest(
                                buildingId, floorId, "   ", "Blank title", IncidentType.FIRE, SeverityLevel.HIGH))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.violations").isNotEmpty());

        mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new EmergencyActivationRequest(
                                buildingId, otherFloorId, "Wrong floor", "Floor belongs to another building",
                                IncidentType.FIRE, SeverityLevel.HIGH))))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new EmergencyActivationRequest(
                                999_999L, null, "Missing building", "Unknown building",
                                IncidentType.FIRE, SeverityLevel.HIGH))))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/emergencies")
                        .header(HttpHeaders.AUTHORIZATION, bearer(responderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new EmergencyActivationRequest(
                                buildingId, floorId, "Missing type", "No incident type",
                                null, SeverityLevel.HIGH))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(individualToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new BuildingOccupantRequest(floorId, "Room 3.01", 901.0, 100.0))))
                .andExpect(status().isBadRequest());

        verify(realtimeNotificationPublisher, never()).publishGlobal(any());
    }

    @Test
    void accessibleInstructionsUseOnlyApprovedBuildingSourceAndRequireAuthentication() throws Exception {
        User admin = createUser(Role.ADMIN, uniqueEmail("ai-admin"));
        String adminToken = login(admin.getEmail(), PASSWORD);
        long buildingId = createBuilding(adminToken, "AI Building " + UUID.randomUUID());

        User individual = createUser(Role.INDIVIDUAL, uniqueEmail("ai-individual"));
        String token = login(individual.getEmail(), PASSWORD);

        mockMvc.perform(post("/api/v1/accessible-instructions/buildings/{id}", buildingId))
                .andExpect(status().isUnauthorized());

        MvcResult result = mockMvc.perform(post("/api/v1/accessible-instructions/buildings/{id}", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.buildingId").value(buildingId))
                .andExpect(jsonPath("$.approvedSource").value("Use the north stairwell"))
                .andExpect(jsonPath("$.approvedOnly").value(true))
                .andExpect(jsonPath("$.fallbackUsed").value(true))
                .andExpect(jsonPath("$.provider").value("deterministic-fallback"))
                .andExpect(jsonPath("$.alternatives.length()").value(4))
                .andExpect(jsonPath("$.generatedLabel").isNotEmpty())
                .andExpect(jsonPath("$.safetyNotice").isNotEmpty())
                .andExpect(jsonPath("$.apiKey").doesNotExist())
                .andReturn();

        JsonNode payload = body(result);
        assertThat(payload.toString()).doesNotContain("Authorization", "api-key");

        mockMvc.perform(get("/api/v1/accessible-instructions/status")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notice").isNotEmpty())
                .andExpect(jsonPath("$.apiKey").doesNotExist());

        mockMvc.perform(post("/api/v1/accessible-instructions/buildings/{id}", 999_999L)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isNotFound());
    }

    private User createUser(Role role, String email) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        user.setFirstName("Test");
        user.setLastName(role.name().charAt(0) + role.name().substring(1).toLowerCase());
        user.setRole(role);
        user.setEnabled(true);
        return userRepository.save(user);
    }

    private User createNamedUser(Role role, String firstName, String lastName) {
        User user = new User();
        user.setEmail(uniqueEmail(firstName.toLowerCase() + "-" + lastName.toLowerCase()));
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setRole(role);
        user.setEnabled(true);
        return userRepository.save(user);
    }

    private void createProfile(String token, Set<AccessibilityRequirement> requirements,
                               boolean requiresDesignatedAssistant) throws Exception {
        AccessibilityProfileRequest request = new AccessibilityProfileRequest(
                "SIMULATED mobility notes",
                "SIMULATED communication notes",
                "en",
                "Demo Contact",
                "555-0100",
                requiresDesignatedAssistant,
                requirements
        );
        mockMvc.perform(post("/api/v1/accessibility-profiles")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated());
    }

    private void registerOccupant(String token, long buildingId, Long floorId, String unitLabel,
                                  Double mapX, Double mapY) throws Exception {
        BuildingOccupantRequest request = new BuildingOccupantRequest(floorId, unitLabel, mapX, mapY);
        mockMvc.perform(post("/api/v1/buildings/{id}/occupants/me", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated());
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode requestFor(JsonNode requests, long requesterId) {
        for (JsonNode request : requests) {
            if (request.path("requesterId").asLong() == requesterId) {
                return request;
            }
        }
        return null;
    }

    private JsonNode occupantFor(JsonNode occupants, long userId) {
        for (JsonNode occupant : occupants) {
            if (occupant.path("userId").asLong() == userId) {
                return occupant;
            }
        }
        return null;
    }

    private List<RealtimeEvent> captureRealtimeEvents() {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(realtimeNotificationPublisher, atLeastOnce()).publishGlobal(captor.capture());
        return captor.getAllValues().stream()
                .filter(RealtimeEvent.class::isInstance)
                .map(RealtimeEvent.class::cast)
                .toList();
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("token").asText();
    }

    private long createBuilding(String token, String name) throws Exception {
        BuildingRequest request = new BuildingRequest(
                name,
                "10 Quay Street",
                "Port City",
                "Harbor",
                "10001",
                "Testland",
                new java.math.BigDecimal("40.7128000"),
                new java.math.BigDecimal("-74.0060000"),
                "Accessible waterfront building",
                "Use the north stairwell"
        );
        MvcResult result = mockMvc.perform(post("/api/v1/buildings")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated())
                .andReturn();
        return readId(result);
    }

    private long createFloor(String token, long buildingId, int floorNumber) throws Exception {
        FloorRequest request = new FloorRequest(
                floorNumber,
                "Level " + floorNumber,
                2,
                "Two accessible exits",
                "plans/harbor-level-" + floorNumber + ".pdf"
        );
        MvcResult result = mockMvc.perform(post("/api/v1/buildings/{id}/floors", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated())
                .andReturn();
        return readId(result);
    }

    private long createEvacuationPoint(String token, long buildingId, long floorId) throws Exception {
        EvacuationPointRequest request = new EvacuationPointRequest(
                floorId,
                "North accessible exit",
                EvacuationPointType.ACCESSIBLE_EXIT,
                "Step-free exit beside the north stairwell",
                new java.math.BigDecimal("40.7130000"),
                new java.math.BigDecimal("-74.0062000"),
                true,
                40,
                "Follow the green accessible-exit signs"
        );
        MvcResult result = mockMvc.perform(post("/api/v1/buildings/{id}/evacuation-points", buildingId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(request)))
                .andExpect(status().isCreated())
                .andReturn();
        return readId(result);
    }

    private long readId(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString()).path("id").asLong();
    }

    private boolean containsId(MvcResult result, long id) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        if (!body.isArray()) {
            return false;
        }
        for (JsonNode item : body) {
            if (item.path("id").asLong() == id) {
                return true;
            }
        }
        return false;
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
