package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.AssistanceRequest;
import com.salamaaccess.backend.enums.AssistanceStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AssistanceRequestRepository extends JpaRepository<AssistanceRequest, Long> {

    List<AssistanceRequest> findByIncidentIdAndStatus(Long incidentId, AssistanceStatus status);

    List<AssistanceRequest> findByAssignedResponderIdAndStatus(Long responderId, AssistanceStatus status);

    List<AssistanceRequest> findByStatusOrderByCreatedAtAsc(AssistanceStatus status);

    List<AssistanceRequest> findAllByOrderByCreatedAtDesc();

    List<AssistanceRequest> findByRequesterIdOrderByCreatedAtDesc(Long requesterId);

    List<AssistanceRequest> findByIncidentIdOrderByCreatedAtDesc(Long incidentId);

    List<AssistanceRequest> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);

    boolean existsByIncidentIdAndRequesterId(Long incidentId, Long requesterId);

    Optional<AssistanceRequest> findByIncidentIdAndRequesterId(Long incidentId, Long requesterId);
}
