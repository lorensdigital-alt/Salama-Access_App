package com.salamaaccess.backend;

import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EmergencyDrill;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.EvacuationPoint;
import com.salamaaccess.backend.entity.Floor;
import com.salamaaccess.backend.entity.IncidentUpdate;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.enums.EvacuationPointType;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.PriorityLevel;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.enums.UpdateType;
import com.salamaaccess.backend.repository.AssistanceRequestRepository;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.EmergencyDrillRepository;
import com.salamaaccess.backend.repository.EmergencyIncidentRepository;
import com.salamaaccess.backend.repository.UserRepository;
import com.salamaaccess.backend.security.JwtService;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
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
                .andExpect(jsonPath("$.service").value("salama-access-backend"));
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
        User admin = user("ada@salamaaccess.test", Role.ADMIN, "Ada", "Admin");
        User resident = user("resident@salamaaccess.test", Role.INDIVIDUAL, "Riley", "Resident");
        AccessibilityProfile profile = new AccessibilityProfile();
        profile.setPreferredLanguage("en");
        profile.setEmergencyContactName("Jordan Resident");
        profile.setEmergencyContactPhone("555-0100");
        profile.setRequiresDesignatedAssistant(true);
        profile.setRequirements(new LinkedHashSet<>(Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)));
        resident.setAccessibilityProfile(profile);
        resident = userRepository.save(resident);
        User responder = user("responder@salamaaccess.test", Role.RESPONDER, "Sam", "Responder");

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
        assertThat(userRepository.findByEmailIgnoreCase("resident@salamaaccess.test")).isPresent();
        assertThat(request.getId()).isNotNull();
        assertThat(request.getStatus()).isEqualTo(AssistanceStatus.PENDING);
        assertThat(incident.getStatus()).isEqualTo(IncidentStatus.ACTIVE);
        assertThat(drill.getId()).isNotNull();

        String token = jwtService.generateToken(new SalamaAccessUserDetails(admin));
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
