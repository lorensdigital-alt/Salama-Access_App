package com.safepath.backend.controller;

import com.safepath.backend.dto.response.BuildingResponse;
import com.safepath.backend.dto.response.UserResponse;
import com.safepath.backend.security.SafePathUserDetails;
import com.safepath.backend.service.AuthService;
import com.safepath.backend.service.BuildingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users", description = "Current-user operations")
public class UserController {

    private final AuthService authService;
    private final BuildingService buildingService;

    public UserController(AuthService authService, BuildingService buildingService) {
        this.authService = authService;
        this.buildingService = buildingService;
    }

    @GetMapping("/me")
    @Operation(summary = "Return the authenticated user")
    public UserResponse me(@AuthenticationPrincipal SafePathUserDetails principal) {
        return authService.currentUser(principal);
    }

    @GetMapping("/me/buildings")
    @Operation(summary = "List buildings the authenticated user is registered to")
    public List<BuildingResponse> myBuildings(@AuthenticationPrincipal SafePathUserDetails principal) {
        return buildingService.listMyBuildings(principal);
    }
}
