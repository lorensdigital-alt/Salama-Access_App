package com.safepath.backend.repository;

import com.safepath.backend.entity.GuidanceDecisionAudit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GuidanceDecisionAuditRepository extends JpaRepository<GuidanceDecisionAudit, Long> {

    List<GuidanceDecisionAudit> findBySessionIdOrderByDecidedAtAsc(Long sessionId);

    List<GuidanceDecisionAudit> findByIncidentIdOrderByDecidedAtDesc(Long incidentId);
}
