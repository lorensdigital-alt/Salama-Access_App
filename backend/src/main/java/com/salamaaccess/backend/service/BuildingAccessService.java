package com.salamaaccess.backend.service;

import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.entity.FloorPlan;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.BuildingRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Shared building-ownership enforcement for mapping and simulation endpoints. */
@Service
public class BuildingAccessService {

    public static final String OWNERSHIP_MESSAGE = "You can only manage buildings you administer";

    private final BuildingRepository buildingRepository;
    private final CurrentUserService currentUserService;

    public BuildingAccessService(BuildingRepository buildingRepository, CurrentUserService currentUserService) {
        this.buildingRepository = buildingRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public Building requireAdminBuilding(com.salamaaccess.backend.security.SalamaAccessUserDetails principal, Long buildingId) {
        User actor = currentUserService.require(principal);
        Building building = buildingRepository.findById(buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Building", buildingId));
        requireAdmin(actor, building);
        return building;
    }

    public void requireAdmin(User actor, Building building) {
        if (actor.getRole() != Role.ADMIN || building.getAdministrator() == null
                || !building.getAdministrator().getId().equals(actor.getId())) {
            throw new AccessDeniedException(OWNERSHIP_MESSAGE);
        }
    }

    public Building requireAdminPlan(User actor, FloorPlan plan) {
        requireAdmin(actor, plan.getFloor().getBuilding());
        return plan.getFloor().getBuilding();
    }

    public boolean isPrivileged(User actor) {
        return actor.getRole() == Role.ADMIN || actor.getRole() == Role.RESPONDER;
    }
}
