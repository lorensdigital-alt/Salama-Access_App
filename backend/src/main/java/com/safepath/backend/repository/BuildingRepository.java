package com.safepath.backend.repository;

import com.safepath.backend.entity.Building;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BuildingRepository extends JpaRepository<Building, Long> {

    List<Building> findByAdministratorId(Long administratorId);

    List<Building> findAllByOrderByNameAsc();

    boolean existsByNameIgnoreCaseAndCityIgnoreCase(String name, String city);
}
