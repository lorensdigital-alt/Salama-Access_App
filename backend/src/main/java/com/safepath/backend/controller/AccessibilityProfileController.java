package com.safepath.backend.controller;

import com.safepath.backend.dto.request.AccessibilityProfileRequest;
import com.safepath.backend.dto.response.AccessibilityProfileResponse;
import com.safepath.backend.security.SafePathUserDetails;
import com.safepath.backend.service.AccessibilityProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/accessibility-profiles")
@Tag(name = "Accessibility Profiles", description = "User-owned accessibility needs and assistance requirements")
public class AccessibilityProfileController {

    private final AccessibilityProfileService profileService;

    public AccessibilityProfileController(AccessibilityProfileService profileService) {
        this.profileService = profileService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create the current user's accessibility profile")
    public AccessibilityProfileResponse create(@AuthenticationPrincipal SafePathUserDetails principal,
                                               @Valid @RequestBody AccessibilityProfileRequest request) {
        return profileService.create(principal, request);
    }

    @GetMapping("/me")
    @Operation(summary = "Read the current user's accessibility profile")
    public AccessibilityProfileResponse getMine(@AuthenticationPrincipal SafePathUserDetails principal) {
        return profileService.getMine(principal);
    }

    @PutMapping("/me")
    @Operation(summary = "Update the current user's accessibility profile")
    public AccessibilityProfileResponse updateMine(@AuthenticationPrincipal SafePathUserDetails principal,
                                                   @Valid @RequestBody AccessibilityProfileRequest request) {
        return profileService.updateMine(principal, request);
    }

    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete the current user's accessibility profile")
    public void deleteMine(@AuthenticationPrincipal SafePathUserDetails principal) {
        profileService.deleteMine(principal);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all accessibility profiles (administrators only)")
    public List<AccessibilityProfileResponse> listAll() {
        return profileService.listAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Read an accessibility profile by id (administrators only)")
    public AccessibilityProfileResponse getById(@PathVariable Long id) {
        return profileService.getById(id);
    }
}
