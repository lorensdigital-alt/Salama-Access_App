package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.request.SensorEventRequest;
import com.salamaaccess.backend.dto.response.EmergencyIncidentResponse;
import com.salamaaccess.backend.dto.response.SensorEventResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.SensorEvent;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.ActivationSource;
import com.salamaaccess.backend.enums.SensorEventStatus;
import com.salamaaccess.backend.enums.SensorSource;
import com.salamaaccess.backend.enums.SeverityLevel;
import com.salamaaccess.backend.repository.BuildingRepository;
import com.salamaaccess.backend.repository.FloorRepository;
import com.salamaaccess.backend.repository.NavigationNodeRepository;
import com.salamaaccess.backend.repository.SensorEventRepository;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import com.salamaaccess.backend.service.sensor.SimulatedSensorEventAdapter;
import com.salamaaccess.backend.websocket.RealtimeEventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SensorEventServiceTest {

    private SensorEventRepository repository;
    private BuildingRepository buildingRepository;
    private BuildingAccessService accessService;
    private EmergencyService emergencyService;
    private RealtimeEventService realtimeEventService;
    private SensorEventService service;
    private SalamaAccessUserDetails principal;

    @BeforeEach
    void setUp() {
        repository = mock(SensorEventRepository.class);
        buildingRepository = mock(BuildingRepository.class);
        accessService = mock(BuildingAccessService.class);
        emergencyService = mock(EmergencyService.class);
        realtimeEventService = mock(RealtimeEventService.class);
        principal = mock(SalamaAccessUserDetails.class);
        CurrentUserService currentUserService = mock(CurrentUserService.class);

        User actor = new User();
        ReflectionTestUtils.setField(actor, "id", 1L);
        Building building = new Building();
        ReflectionTestUtils.setField(building, "id", 2L);

        when(currentUserService.require(principal)).thenReturn(actor);
        when(accessService.requireAdminBuilding(principal, 2L)).thenReturn(building);
        when(buildingRepository.findById(2L)).thenReturn(Optional.of(building));
        AtomicLong sequence = new AtomicLong(100L);
        when(repository.save(any(SensorEvent.class))).thenAnswer(invocation -> {
            SensorEvent event = invocation.getArgument(0);
            if (event.getId() == null) {
                ReflectionTestUtils.setField(event, "id", sequence.incrementAndGet());
            }
            return event;
        });

        service = new SensorEventService(repository, buildingRepository, mock(FloorRepository.class),
                mock(NavigationNodeRepository.class), accessService, currentUserService,
                List.of(new SimulatedSensorEventAdapter()), emergencyService,
                mock(GuidanceOrchestrator.class), realtimeEventService);
    }

    @Test
    void unsupportedHardwareSourceIsRejectedWithoutActivation() {
        SensorEventResponse response = service.receive(principal, request(SensorSource.IOT_SENSOR, false));

        assertThat(response.status()).isEqualTo(SensorEventStatus.REJECTED);
        assertThat(response.simulated()).isFalse();
        verify(emergencyService, never()).activateWithSource(any(), any(), any());
        verify(realtimeEventService, never()).publish(any());
    }

    @Test
    void duplicateEventIsDiscardedWithoutActivation() {
        when(repository.findBySourceAndEventTypeAndPayloadJsonAndEventTimeBetween(
                eq(SensorSource.SIMULATED_FIRE_ALARM), eq("FIRE_ALARM"), any(),
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(new SensorEvent()));

        SensorEventResponse response = service.receive(principal,
                request(SensorSource.SIMULATED_FIRE_ALARM, true));

        assertThat(response.status()).isEqualTo(SensorEventStatus.DISCARDED);
        assertThat(response.validationNotes()).contains("Duplicate");
        verify(emergencyService, never()).activateWithSource(any(), any(), any());
    }

    @Test
    void validatedSimulatedEventActivatesIncidentWithLabelledSource() {
        when(emergencyService.activeIncidentsForBuilding(2L)).thenReturn(List.of());
        EmergencyIncident incident = incident(77L);
        when(emergencyService.activateWithSource(any(), any(), eq(ActivationSource.SIMULATED_FIRE_ALARM)))
                .thenReturn(EmergencyIncidentResponse.from(incident));
        when(emergencyService.getIncidentEntity(77L)).thenReturn(incident);

        SensorEventResponse response = service.receive(principal,
                request(SensorSource.SIMULATED_FIRE_ALARM, true));

        assertThat(response.status()).isEqualTo(SensorEventStatus.VALIDATED);
        assertThat(response.simulated()).isTrue();
        assertThat(response.simulationLabel()).contains("SIMULATED");
        assertThat(response.incidentId()).isEqualTo(77L);
        verify(emergencyService).activateWithSource(any(), any(), eq(ActivationSource.SIMULATED_FIRE_ALARM));
        verify(realtimeEventService).publish(any());
    }

    private SensorEventRequest request(SensorSource source, boolean createIncident) {
        return new SensorEventRequest(source, "FIRE_ALARM", 2L, null, null, SeverityLevel.HIGH,
                Instant.now().minus(1, ChronoUnit.MINUTES), "{\"simulation\":true}", createIncident,
                "Simulated fire", "Simulation only");
    }

    private EmergencyIncident incident(Long id) {
        EmergencyIncident incident = new EmergencyIncident();
        ReflectionTestUtils.setField(incident, "id", id);
        return incident;
    }
}
