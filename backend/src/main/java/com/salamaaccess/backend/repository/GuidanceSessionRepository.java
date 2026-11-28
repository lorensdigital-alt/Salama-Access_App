package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.GuidanceSession;
import com.salamaaccess.backend.enums.GuidanceSessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface GuidanceSessionRepository extends JpaRepository<GuidanceSession, Long> {

    Optional<GuidanceSession> findByIncidentIdAndUserId(Long incidentId, Long userId);

    List<GuidanceSession> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);

    List<GuidanceSession> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<GuidanceSession> findByStatusOrderByCreatedAtAsc(GuidanceSessionStatus status);

    List<GuidanceSession> findByStatusInOrderByCreatedAtAsc(Collection<GuidanceSessionStatus> statuses);

    boolean existsByIncidentIdAndUserId(Long incidentId, Long userId);
}
