package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.enums.HazardStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HazardEventRepository extends JpaRepository<HazardEvent, Long> {

    List<HazardEvent> findByFloorIdAndStatusOrderByReportedAtDesc(Long floorId, HazardStatus status);

    List<HazardEvent> findByFloorIdAndStatusInOrderByReportedAtDesc(Long floorId, List<HazardStatus> statuses);

    List<HazardEvent> findByIncidentIdAndStatusOrderByReportedAtDesc(Long incidentId, HazardStatus status);

    List<HazardEvent> findByEdgeIdAndStatus(Long edgeId, HazardStatus status);

    List<HazardEvent> findByEdgeIdAndStatusIn(Long edgeId, List<HazardStatus> statuses);

    List<HazardEvent> findByNodeIdAndStatusIn(Long nodeId, List<HazardStatus> statuses);

    List<HazardEvent> findAllByOrderByReportedAtDesc();
}
