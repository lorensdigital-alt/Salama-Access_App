package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.NavigationEdge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NavigationEdgeRepository extends JpaRepository<NavigationEdge, Long> {

    List<NavigationEdge> findByFloorPlanIdOrderByIdAsc(Long floorPlanId);

    List<NavigationEdge> findByFloorPlanIdAndFromNodeIdOrderByIdAsc(Long floorPlanId, Long fromNodeId);

    List<NavigationEdge> findByFloorPlanIdAndToNodeIdOrderByIdAsc(Long floorPlanId, Long toNodeId);
}
