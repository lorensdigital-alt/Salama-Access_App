package com.safepath.backend;

import com.safepath.backend.entity.AccessibilityProfile;
import com.safepath.backend.entity.AssistanceRequest;
import com.safepath.backend.entity.Building;
import com.safepath.backend.entity.EmergencyDrill;
import com.safepath.backend.entity.EmergencyIncident;
import com.safepath.backend.entity.EvacuationPoint;
import com.safepath.backend.entity.Floor;
import com.safepath.backend.entity.IncidentUpdate;
import com.safepath.backend.entity.User;
import com.safepath.backend.enums.AccessibilityRequirement;
import com.safepath.backend.enums.AssistanceStatus;
import com.safepath.backend.enums.EvacuationPointType;
import com.safepath.backend.enums.IncidentStatus;
import com.safepath.backend.enums.IncidentType;
import com.safepath.backend.enums.PriorityLevel;
import com.safepath.backend.enums.Role;
import com.safepath.backend.enums.SeverityLevel;
import com.safepath.backend.enums.UpdateType;
import com.safepath.backend.repository.AssistanceRequestRepository;
import com.safepath.backend.repository.BuildingRepository;
import com.safepath.backend.repository.EmergencyDrillRepository;
import com.safepath.backend.repository.EmergencyIncidentRepository;
import com.safepath.backend.repository.UserRepository;
import com.safepath.backend.security.JwtService;
import com.safepath.backend.security.SafePathUserDetails;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PlatformArchitectureTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BuildingRepository buildingRepository;

    @Autowired
    private EmergencyIncidentRepository incidentRepository;

    @Autowired
    private AssistanceRequestRepository assistanceRequestRepository;

    @Autowired
    private EmergencyDrillRepository drillRepository;

    @Autowired
    private JwtService jwtService;

    @Test
    void healthIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("safepath-backend"));
    }

    @Test
    void protectedRouteRejectsMissingAndInvalidTokens() throws Exception {
        mockMvc.perform(get("/api/v1/buildings"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/buildings").header(HttpHeaders.AUTHORIZATION, "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void domainGraphPersistsAndValidTokenPassesTheSecurityFilter() throws Exception {
        User admin = user("ada@safepath.test", Role.ADMIN, "Ada", "Admin");
        User resident = user("resident@safepath.test", Role.INDIVIDUAL, "Riley", "Resident");
        AccessibilityProfile profile = new AccessibilityProfile();
        profile.setPreferredLanguage("en");
        profile.setEmergencyContactName("Jordan Resident");
        profile.setEmergencyContactPhone("555-0100");
        profile.setRequiresDesignatedAssistant(true);
        profile.setRequirements(new LinkedHashSet<>(Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)));
        resident.setAccessibilityProfile(profile);
        resident = userRepository.save(resident);
        User responder = user("responder@safepath.test", Role.RESPONDER, "Sam", "Responder");

        Building building = new Building();
        building.setName("Harbor Hall");
        building.setAddressLine("10 Quay Street");
        building.setCity("Port City");
        building.setLatitude(new BigDecimal("40.7128000"));
        building.setLongitude(new BigDecimal("-74.0060000"));
        building.setAdministrator(admin);

        Floor floor = new Floor();
        floor.setFloorNumber(1);
        floor.setLabel("Level 1");
        floor.setAccessibleExitCount(2);
        building.addFloor(floor);

        EvacuationPoint point = new EvacuationPoint();
        point.setName("North refuge");
        point.setPointType(EvacuationPointType.REFUGE_AREA);
        point.setWheelchairAccessible(true);
        point.setCapacity(12);
        point.setFloor(floor);
        building.addEvacuationPoint(point);
        buildingRepository.save(building);

        EmergencyIncident incident = new EmergencyIncident();
        incident.setBuilding(building);
        incident.setFloor(floor);
        incident.setReportedBy(resident);
        incident.setTitle("Smoke on level 1");
        incident.setIncidentType(IncidentType.FIRE);
        incident.setSeverity(SeverityLevel.HIGH);
        incident.setStartedAt(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        IncidentUpdate update = new IncidentUpdate();
        update.setAuthor(admin);
        update.setUpdateType(UpdateType.OPERATIONAL);
        update.setMessage("Refuge area is staffed");
        incident.addUpdate(update);
        incidentRepository.save(incident);

        AssistanceRequest request = new AssistanceRequest();
        request.setRequester(resident);
        request.setAssignedResponder(responder);
        request.setFloor(floor);
        request.setEvacuationPoint(point);
        request.setPriority(PriorityLevel.IMMEDIATE);
        request.setLocationNote("Outside room 112");
        request.setRequirements(new LinkedHashSet<>(Set.of(
                AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                AccessibilityRequirement.DESIGNATED_ASSISTANCE
        )));
        incident.addAssistanceRequest(request);
        assistanceRequestRepository.save(request);

        EmergencyDrill drill = new EmergencyDrill();
        drill.setBuilding(building);
        drill.setOrganizedBy(admin);
        drill.setTitle("November evacuation drill");
        drill.setScenarioType(IncidentType.FIRE);
        drill.setScheduledStart(Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS));
        drill.setParticipantTarget(40);
        drillRepository.save(drill);

        assertThat(resident.getAccessibilityProfile().getId()).isNotNull();
        assertThat(userRepository.findByEmailIgnoreCase("resident@safepath.test")).isPresent();
        assertThat(request.getId()).isNotNull();
        assertThat(request.getStatus()).isEqualTo(AssistanceStatus.PENDING);
        assertThat(incident.getStatus()).isEqualTo(IncidentStatus.ACTIVE);
        assertThat(drill.getId()).isNotNull();

        String token = jwtService.generateToken(new SafePathUserDetails(admin));
        mockMvc.perform(get("/api/v1/buildings").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    private User user(String email, Role role, String firstName, String lastName) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash("not-a-real-password-hash");
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setRole(role);
        return userRepository.save(user);
    }
}
