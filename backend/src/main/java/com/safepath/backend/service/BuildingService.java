package com.safepath.backend.service;

import com.safepath.backend.dto.request.BuildingOccupantRequest;
import com.safepath.backend.dto.request.BuildingRequest;
import com.safepath.backend.dto.request.EvacuationPointRequest;
import com.safepath.backend.dto.request.FloorRequest;
import com.safepath.backend.dto.response.BuildingDetailResponse;
import com.safepath.backend.dto.response.BuildingOccupantResponse;
import com.safepath.backend.dto.response.BuildingResponse;
import com.safepath.backend.dto.response.EvacuationPointResponse;
import com.safepath.backend.dto.response.FloorResponse;
import com.safepath.backend.entity.Building;
import com.safepath.backend.entity.BuildingOccupant;
import com.safepath.backend.entity.EvacuationPoint;
import com.safepath.backend.entity.Floor;
import com.safepath.backend.entity.User;
import com.safepath.backend.exception.ConflictException;
import com.safepath.backend.exception.ResourceNotFoundException;
import com.safepath.backend.repository.BuildingOccupantRepository;
import com.safepath.backend.repository.BuildingRepository;
import com.safepath.backend.repository.EvacuationPointRepository;
import com.safepath.backend.repository.FloorRepository;
import com.safepath.backend.security.SafePathUserDetails;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class BuildingService {

    private final BuildingRepository buildingRepository;
    private final FloorRepository floorRepository;
    private final EvacuationPointRepository evacuationPointRepository;
    private final BuildingOccupantRepository buildingOccupantRepository;
    private final CurrentUserService currentUserService;

    public BuildingService(BuildingRepository buildingRepository,
                           FloorRepository floorRepository,
                           EvacuationPointRepository evacuationPointRepository,
                           BuildingOccupantRepository buildingOccupantRepository,
                           CurrentUserService currentUserService) {
        this.buildingRepository = buildingRepository;
        this.floorRepository = floorRepository;
        this.evacuationPointRepository = evacuationPointRepository;
        this.buildingOccupantRepository = buildingOccupantRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public BuildingResponse create(SafePathUserDetails principal, BuildingRequest request) {
        User administrator = currentUserService.require(principal);
        if (buildingRepository.existsByNameIgnoreCaseAndCityIgnoreCase(request.name().trim(), request.city().trim())) {
            throw new ConflictException("A building with this name already exists in the city");
        }

        Building building = new Building();
        apply(building, request);
        building.setAdministrator(administrator);
        return BuildingResponse.from(buildingRepository.save(building));
    }

    @Transactional(readOnly = true)
    public List<BuildingResponse> list() {
        return buildingRepository.findAllByOrderByNameAsc().stream()
                .map(BuildingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public BuildingDetailResponse getDetail(Long id) {
        Building building = requireBuilding(id);
        return BuildingDetailResponse.from(building);
    }

    @Transactional
    public BuildingResponse update(SafePathUserDetails principal, Long id, BuildingRequest request) {
        Building building = requireOwnedBuilding(principal, id);
        if (!building.getName().equalsIgnoreCase(request.name().trim())
                || !building.getCity().equalsIgnoreCase(request.city().trim())) {
            if (buildingRepository.existsByNameIgnoreCaseAndCityIgnoreCase(request.name().trim(), request.city().trim())) {
                throw new ConflictException("A building with this name already exists in the city");
            }
        }
        apply(building, request);
        return BuildingResponse.from(buildingRepository.save(building));
    }

    @Transactional
    public FloorResponse addFloor(SafePathUserDetails principal, Long buildingId, FloorRequest request) {
        Building building = requireOwnedBuilding(principal, buildingId);
        if (floorRepository.existsByBuildingIdAndFloorNumber(buildingId, request.floorNumber())) {
            throw new ConflictException("Floor " + request.floorNumber() + " already exists in this building");
        }

        Floor floor = new Floor();
        floor.setBuilding(building);
        floor.setFloorNumber(request.floorNumber());
        floor.setLabel(request.label().trim());
        floor.setAccessibleExitCount(request.accessibleExitCount());
        floor.setNotes(trimToNull(request.notes()));
        floor.setFloorPlanReference(trimToNull(request.floorPlanReference()));
        return FloorResponse.from(floorRepository.save(floor));
    }

    @Transactional(readOnly = true)
    public List<FloorResponse> listFloors(Long buildingId) {
        requireBuilding(buildingId);
        return floorRepository.findByBuildingIdOrderByFloorNumberAsc(buildingId).stream()
                .map(FloorResponse::from)
                .toList();
    }

    @Transactional
    public EvacuationPointResponse addEvacuationPoint(SafePathUserDetails principal,
                                                      Long buildingId,
                                                      EvacuationPointRequest request) {
        Building building = requireOwnedBuilding(principal, buildingId);
        Floor floor = resolveFloor(buildingId, request.floorId());

        EvacuationPoint point = new EvacuationPoint();
        point.setBuilding(building);
        point.setFloor(floor);
        apply(point, request);
        return EvacuationPointResponse.from(evacuationPointRepository.save(point));
    }

    @Transactional(readOnly = true)
    public List<EvacuationPointResponse> listEvacuationPoints(Long buildingId) {
        requireBuilding(buildingId);
        return evacuationPointRepository.findByBuildingId(buildingId).stream()
                .map(EvacuationPointResponse::from)
                .toList();
    }

    @Transactional
    public EvacuationPointResponse updateEvacuationPoint(SafePathUserDetails principal,
                                                         Long buildingId,
                                                         Long pointId,
                                                         EvacuationPointRequest request) {
        requireOwnedBuilding(principal, buildingId);
        EvacuationPoint point = evacuationPointRepository.findByIdAndBuildingId(pointId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Evacuation point", pointId));
        Floor floor = resolveFloor(buildingId, request.floorId());
        point.setFloor(floor);
        apply(point, request);
        return EvacuationPointResponse.from(evacuationPointRepository.save(point));
    }

    @Transactional
    public void deleteEvacuationPoint(SafePathUserDetails principal, Long buildingId, Long pointId) {
        requireOwnedBuilding(principal, buildingId);
        EvacuationPoint point = evacuationPointRepository.findByIdAndBuildingId(pointId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Evacuation point", pointId));
        evacuationPointRepository.delete(point);
    }

    @Transactional
    public BuildingOccupantResponse registerOccupant(SafePathUserDetails principal,
                                                     Long buildingId,
                                                     BuildingOccupantRequest request) {
        User user = currentUserService.require(principal);
        Building building = requireBuilding(buildingId);
        if (buildingOccupantRepository.existsByBuildingIdAndUserId(buildingId, user.getId())) {
            throw new ConflictException("You are already registered to this building");
        }

        BuildingOccupant occupant = new BuildingOccupant();
        occupant.setBuilding(building);
        occupant.setUser(user);
        if (request != null) {
            occupant.setFloor(resolveFloor(buildingId, request.floorId()));
            occupant.setUnitLabel(trimToNull(request.unitLabel()));
            occupant.setMapX(request.mapX());
            occupant.setMapY(request.mapY());
        }
        return BuildingOccupantResponse.from(buildingOccupantRepository.save(occupant));
    }

    @Transactional
    public void unregisterOccupant(SafePathUserDetails principal, Long buildingId) {
        User user = currentUserService.require(principal);
        requireBuilding(buildingId);
        BuildingOccupant occupant = buildingOccupantRepository.findByBuildingIdAndUserId(buildingId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Building registration", buildingId));
        buildingOccupantRepository.delete(occupant);
    }

    @Transactional(readOnly = true)
    public List<BuildingResponse> listMyBuildings(SafePathUserDetails principal) {
        User user = currentUserService.require(principal);
        return buildingOccupantRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(BuildingOccupant::getBuilding)
                .map(BuildingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BuildingOccupantResponse> listOccupants(Long buildingId) {
        requireBuilding(buildingId);
        return buildingOccupantRepository.findByBuildingIdOrderByCreatedAtAsc(buildingId).stream()
                .map(BuildingOccupantResponse::from)
                .toList();
    }

    private Building requireBuilding(Long id) {
        return buildingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Building", id));
    }

    private Building requireOwnedBuilding(SafePathUserDetails principal, Long id) {
        User actor = currentUserService.require(principal);
        Building building = requireBuilding(id);
        if (!building.getAdministrator().getId().equals(actor.getId())) {
            throw new AccessDeniedException("You can only manage buildings you administer");
        }
        return building;
    }

    private Floor resolveFloor(Long buildingId, Long floorId) {
        if (floorId == null) {
            return null;
        }
        return floorRepository.findByIdAndBuildingId(floorId, buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Floor", floorId));
    }

    private void apply(Building building, BuildingRequest request) {
        building.setName(request.name().trim());
        building.setAddressLine(request.addressLine().trim());
        building.setCity(request.city().trim());
        building.setRegion(trimToNull(request.region()));
        building.setPostalCode(trimToNull(request.postalCode()));
        building.setCountry(trimToNull(request.country()));
        building.setLatitude(request.latitude());
        building.setLongitude(request.longitude());
        building.setDescription(trimToNull(request.description()));
        building.setEvacuationInformation(trimToNull(request.evacuationInformation()));
    }

    private void apply(EvacuationPoint point, EvacuationPointRequest request) {
        point.setName(request.name().trim());
        point.setPointType(request.pointType());
        point.setDescription(trimToNull(request.description()));
        point.setLatitude(request.latitude());
        point.setLongitude(request.longitude());
        point.setWheelchairAccessible(request.wheelchairAccessible());
        point.setCapacity(request.capacity());
        point.setInstructions(trimToNull(request.instructions()));
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
