package com.safepath.backend.repository;

import com.safepath.backend.entity.GuidanceStep;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GuidanceStepRepository extends JpaRepository<GuidanceStep, Long> {

    List<GuidanceStep> findByRouteIdOrderByStepNumberAsc(Long routeId);
}
