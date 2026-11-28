package com.salamaaccess.backend.repository;

import com.salamaaccess.backend.entity.AccessibilityProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AccessibilityProfileRepository extends JpaRepository<AccessibilityProfile, Long> {

    Optional<AccessibilityProfile> findByUserId(Long userId);

    boolean existsByUserId(Long userId);
}
