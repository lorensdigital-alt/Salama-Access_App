package com.safepath.backend.service;

import com.safepath.backend.dto.request.AccessibilityProfileRequest;
import com.safepath.backend.dto.response.AccessibilityProfileResponse;
import com.safepath.backend.entity.AccessibilityProfile;
import com.safepath.backend.entity.User;
import com.safepath.backend.enums.AccessibilityRequirement;
import com.safepath.backend.exception.ConflictException;
import com.safepath.backend.exception.ResourceNotFoundException;
import com.safepath.backend.repository.AccessibilityProfileRepository;
import com.safepath.backend.security.SafePathUserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class AccessibilityProfileService {

    private final AccessibilityProfileRepository profileRepository;
    private final CurrentUserService currentUserService;

    public AccessibilityProfileService(AccessibilityProfileRepository profileRepository,
                                       CurrentUserService currentUserService) {
        this.profileRepository = profileRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public AccessibilityProfileResponse create(SafePathUserDetails principal, AccessibilityProfileRequest request) {
        User user = currentUserService.require(principal);
        if (profileRepository.existsByUserId(user.getId())) {
            throw new ConflictException("An accessibility profile already exists for this user");
        }

        AccessibilityProfile profile = new AccessibilityProfile();
        profile.setUser(user);
        apply(profile, request);
        return AccessibilityProfileResponse.from(profileRepository.save(profile));
    }

    @Transactional(readOnly = true)
    public AccessibilityProfileResponse getMine(SafePathUserDetails principal) {
        User user = currentUserService.require(principal);
        return profileRepository.findByUserId(user.getId())
                .map(AccessibilityProfileResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Accessibility profile", user.getId()));
    }

    @Transactional
    public AccessibilityProfileResponse updateMine(SafePathUserDetails principal, AccessibilityProfileRequest request) {
        User user = currentUserService.require(principal);
        AccessibilityProfile profile = profileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Accessibility profile", user.getId()));
        apply(profile, request);
        return AccessibilityProfileResponse.from(profileRepository.save(profile));
    }

    @Transactional
    public void deleteMine(SafePathUserDetails principal) {
        User user = currentUserService.require(principal);
        AccessibilityProfile profile = profileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Accessibility profile", user.getId()));
        // Clear the inverse one-to-one reference so Hibernate does not retain the profile.
        user.setAccessibilityProfile(null);
        profileRepository.delete(profile);
        profileRepository.flush();
    }

    @Transactional(readOnly = true)
    public AccessibilityProfileResponse getById(Long id) {
        return profileRepository.findById(id)
                .map(AccessibilityProfileResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Accessibility profile", id));
    }

    @Transactional(readOnly = true)
    public List<AccessibilityProfileResponse> listAll() {
        return profileRepository.findAll().stream()
                .map(AccessibilityProfileResponse::from)
                .toList();
    }

    private void apply(AccessibilityProfile profile, AccessibilityProfileRequest request) {
        profile.setMobilityNotes(trimToNull(request.mobilityNotes()));
        profile.setCommunicationNotes(trimToNull(request.communicationNotes()));
        profile.setPreferredLanguage(trimToNull(request.preferredLanguage()));
        profile.setEmergencyContactName(trimToNull(request.emergencyContactName()));
        profile.setEmergencyContactPhone(trimToNull(request.emergencyContactPhone()));
        profile.setRequiresDesignatedAssistant(request.requiresDesignatedAssistant());

        Set<AccessibilityRequirement> requirements = request.requirements() == null
                ? Set.of()
                : new LinkedHashSet<>(request.requirements());
        profile.setRequirements(requirements);
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
