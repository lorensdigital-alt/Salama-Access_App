package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.AssistanceRequestCreateRequest;
import com.salamaaccess.backend.dto.request.AssistanceStatusUpdateRequest;
import com.salamaaccess.backend.dto.response.AssistanceRequestResponse;
import com.salamaaccess.backend.entity.AccessibilityProfile;
import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.AssistanceStatus;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.PriorityLevel;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.exception.ConflictException;
import com.salamaaccess.backend.repository.AssistanceRequestRepository;
import com.salamaaccess.backend.repository.BuildingOccupantRepository;
import com.salamaaccess.backend.repository.EmergencyIncidentRepository;
import com.salamaaccess.backend.repository.EvacuationPointRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.LinkedHashSet;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssistanceRequestServiceTest {

    @Mock
    private AssistanceRequestRepository assistanceRequestRepository;

    @Mock
    private EmergencyIncidentRepository incidentRepository;

    @Mock
    private FloorRepository floorRepository;

    @Mock
    private EvacuationPointRepository evacuationPointRepository;

    @Mock
    private BuildingOccupantRepository buildingOccupantRepository;

    @Mock
    private RealtimeEventService realtimeEventService;

    @Mock
    private CurrentUserService currentUserService;

    private AssistanceRequestService service;

    @BeforeEach
    void setUp() {
        service = new AssistanceRequestService(
                assistanceRequestRepository,
                incidentRepository,
                floorRepository,
                evacuationPointRepository,
                buildingOccupantRepository,
                realtimeEventService,
                currentUserService
        );
    }

    @Test
    void createCopiesProfileRequirementsWhenRequestRequirementsAreEmpty() {
        User requester = user(1L, Role.INDIVIDUAL);
        AccessibilityProfile profile = new AccessibilityProfile();
        profile.setUser(requester);
        profile.setRequirements(new LinkedHashSet<>(Set.of(
                AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                AccessibilityRequirement.AUDIO_INSTRUCTIONS
        )));
        requester.setAccessibilityProfile(profile);

        Building building = building(10L);
        EmergencyIncident incident = incident(100L, building);
        SalamaAccessUserDetails principal = new SalamaAccessUserDetails(requester);

        when(currentUserService.require(principal)).thenReturn(requester);
        when(incidentRepository.findById(100L)).thenReturn(Optional.of(incident));
        when(assistanceRequestRepository.save(any(AssistanceRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AssistanceRequestResponse response = service.create(
                principal,
                100L,
                new AssistanceRequestCreateRequest(
                        null,
                        null,
                        PriorityLevel.IMMEDIATE,
                        "Outside room 204",
                        "Needs a wheelchair-accessible route",
                        Set.of()
                )
        );

        assertThat(response.status()).isEqualTo(AssistanceStatus.PENDING);
        assertThat(response.priority()).isEqualTo(PriorityLevel.IMMEDIATE);
        assertThat(response.requirements())
                .containsExactlyInAnyOrder(
                        AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.AUDIO_INSTRUCTIONS
                );
    }

    @Test
    void acknowledgeAssignsResponderAndTimestamp() {
        User responder = user(2L, Role.RESPONDER);
        AssistanceRequest request = request(200L, user(1L, Role.INDIVIDUAL), incident(100L, building(10L)));
        SalamaAccessUserDetails principal = new SalamaAccessUserDetails(responder);

        when(currentUserService.require(principal)).thenReturn(responder);
        when(assistanceRequestRepository.findById(200L)).thenReturn(Optional.of(request));
        when(assistanceRequestRepository.save(any(AssistanceRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AssistanceRequestResponse response = service.acknowledge(principal, 200L);

        assertThat(response.status()).isEqualTo(AssistanceStatus.ACKNOWLEDGED);
        assertThat(response.assignedResponderId()).isEqualTo(2L);
        assertThat(response.acknowledgedAt()).isNotNull();
    }

    @Test
    void updateStatusRejectsInvalidTransition() {
        User responder = user(2L, Role.RESPONDER);
        AssistanceRequest request = request(200L, user(1L, Role.INDIVIDUAL), incident(100L, building(10L)));
        SalamaAccessUserDetails principal = new SalamaAccessUserDetails(responder);

        when(currentUserService.require(principal)).thenReturn(responder);
        when(assistanceRequestRepository.findById(200L)).thenReturn(Optional.of(request));

        assertThatThrownBy(() -> service.updateStatus(
                principal,
                200L,
                new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_CONFIRMED)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("in progress");
    }

    @Test
    void updateStatusRequiresAssignedResponderOrAdmin() {
        User assigned = user(2L, Role.RESPONDER);
        User otherResponder = user(3L, Role.RESPONDER);
        AssistanceRequest request = request(200L, user(1L, Role.INDIVIDUAL), incident(100L, building(10L)));
        request.setStatus(AssistanceStatus.ACKNOWLEDGED);
        request.setAssignedResponder(assigned);
        SalamaAccessUserDetails principal = new SalamaAccessUserDetails(otherResponder);

        when(currentUserService.require(principal)).thenReturn(otherResponder);
        when(assistanceRequestRepository.findById(200L)).thenReturn(Optional.of(request));

        assertThatThrownBy(() -> service.updateStatus(
                principal,
                200L,
                new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS)))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("assigned responder");
    }

    @Test
    void updateStatusMovesThroughInProgressAndConfirmed() {
        User responder = user(2L, Role.RESPONDER);
        AssistanceRequest request = request(200L, user(1L, Role.INDIVIDUAL), incident(100L, building(10L)));
        request.setStatus(AssistanceStatus.ACKNOWLEDGED);
        request.setAssignedResponder(responder);
        SalamaAccessUserDetails principal = new SalamaAccessUserDetails(responder);

        when(currentUserService.require(principal)).thenReturn(responder);
        when(assistanceRequestRepository.findById(200L)).thenReturn(Optional.of(request));
        when(assistanceRequestRepository.save(any(AssistanceRequest.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        AssistanceRequestResponse inProgress = service.updateStatus(
                principal,
                200L,
                new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_IN_PROGRESS)
        );
        assertThat(inProgress.status()).isEqualTo(AssistanceStatus.ASSISTANCE_IN_PROGRESS);
        assertThat(inProgress.assistanceStartedAt()).isNotNull();

        AssistanceRequestResponse confirmed = service.updateStatus(
                principal,
                200L,
                new AssistanceStatusUpdateRequest(AssistanceStatus.ASSISTANCE_CONFIRMED)
        );
        assertThat(confirmed.status()).isEqualTo(AssistanceStatus.ASSISTANCE_CONFIRMED);
        assertThat(confirmed.confirmedAt()).isNotNull();
        assertThat(confirmed.resolvedAt()).isNotNull();
    }

    private User user(Long id, Role role) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setEmail("user-" + id + "@salamaaccess.test");
        user.setPasswordHash("hash");
        user.setFirstName("Test");
        user.setLastName("User");
        user.setRole(role);
        user.setEnabled(true);
        return user;
    }

    private Building building(Long id) {
        Building building = new Building();
        ReflectionTestUtils.setField(building, "id", id);
        building.setName("Test Building");
        building.setAddressLine("1 Main Street");
        building.setCity("Test City");
        return building;
    }

    private EmergencyIncident incident(Long id, Building building) {
        EmergencyIncident incident = new EmergencyIncident();
        ReflectionTestUtils.setField(incident, "id", id);
        incident.setBuilding(building);
        incident.setTitle("Test emergency");
        incident.setStatus(IncidentStatus.ACTIVE);
        return incident;
    }

    private AssistanceRequest request(Long id, User requester, EmergencyIncident incident) {
        AssistanceRequest request = new AssistanceRequest();
        ReflectionTestUtils.setField(request, "id", id);
        request.setIncident(incident);
        request.setRequester(requester);
        request.setPriority(PriorityLevel.URGENT);
        request.setStatus(AssistanceStatus.PENDING);
        request.setRequirements(new LinkedHashSet<>());
        return request;
    }
}
