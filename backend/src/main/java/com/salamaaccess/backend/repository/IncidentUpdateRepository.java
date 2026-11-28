package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.IncidentUpdate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentUpdateRepository extends JpaRepository<IncidentUpdate, Long> {

    List<IncidentUpdate> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);
}
