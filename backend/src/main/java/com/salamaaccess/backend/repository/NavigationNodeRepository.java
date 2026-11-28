package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.NavigationNode;
import com.salamaaccess.backend.enums.NavigationNodeType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NavigationNodeRepository extends JpaRepository<NavigationNode, Long> {

    List<NavigationNode> findByFloorPlanIdOrderByIdAsc(Long floorPlanId);

    List<NavigationNode> findByFloorPlanIdAndNodeTypeOrderByIdAsc(Long floorPlanId, NavigationNodeType nodeType);

    Optional<NavigationNode> findByIdAndFloorPlanId(Long id, Long floorPlanId);
}
