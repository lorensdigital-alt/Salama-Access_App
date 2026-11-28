package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.GuidanceRoute;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GuidanceRouteRepository extends JpaRepository<GuidanceRoute, Long> {

    List<GuidanceRoute> findBySessionIdOrderByRouteVersionDesc(Long sessionId);

    Optional<GuidanceRoute> findFirstBySessionIdOrderByRouteVersionDesc(Long sessionId);
}
