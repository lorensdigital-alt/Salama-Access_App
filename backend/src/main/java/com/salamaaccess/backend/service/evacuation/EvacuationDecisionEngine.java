package com.salamaaccess.backend.service.evacuation;

import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ActivationSource;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.SeverityLevel;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Pure, deterministic rule evaluation for evacuation guidance. The engine has no repository,
 * LLM, prompt, or UI dependency; the same immutable {@link Input} always produces the same
 * {@link Decision}.
 */
@Component
public class EvacuationDecisionEngine {

    public static final String SUPPLEMENT_NOTICE =
            "This guidance supplements, and never replaces, official evacuation procedures and responder instructions.";

    public Decision decide(Input input) {
        Objects.requireNonNull(input, "input");
        List<String> warnings = warnings(input);

        if (!input.approvedPlanAvailable() || input.approvedProcedure() == null
                || input.locationProvenance() == null || input.resolvedStartNodeId() == null) {
            return decision(GuidanceOutcome.HUMAN_RESPONSE_REQUIRED, "R00_INSUFFICIENT_DATA",
                    "An approved plan/procedure and a trustworthy resolved start location are required", warnings, false);
        }
        ProcedureSnapshot procedure = input.approvedProcedure();
        if (procedure.evacuationProhibited()) {
            return decision(procedure.hasShelterProcedure() ? GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE
                            : GuidanceOutcome.HUMAN_RESPONSE_REQUIRED,
                    "R10_PROHIBITED_ACTION",
                    "The approved procedure prohibits evacuation for this situation", warnings, false);
        }
        boolean physicalAssistanceRequired = requiresPhysicalAssistance(input);
        if (physicalAssistanceRequired && input.eligibleRoutes().isEmpty()) {
            return decision(procedure.hasShelterProcedure() ? GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE
                            : GuidanceOutcome.HUMAN_RESPONSE_REQUIRED,
                    "R50_NO_SAFE_ROUTE",
                    "No eligible route exists after the safety filter", warnings, false);
        }
        if (physicalAssistanceRequired && procedure.refugeRequiredWhileAwaitingAssistance()
                && hasEligibleRefuge(input)) {
            return decision(GuidanceOutcome.MOVE_TO_DESIGNATED_REFUGE, "R30_REFUGE_PROCEDURE",
                    "The approved procedure directs the occupant to a designated refuge area", warnings, true);
        }
        if (physicalAssistanceRequired) {
            return decision(GuidanceOutcome.EVACUATE_WITH_ASSISTANCE, "R20_ASSISTANCE_REQUIRED",
                    "The occupant requires physical assistance under the approved procedure", warnings, true);
        }
        if (hasAccessibleRoute(input)) {
            return decision(GuidanceOutcome.EVACUATE_INDEPENDENTLY, "R40_ACCESSIBLE_ROUTE",
                    "An approved, accessible, hazard-free route exists", warnings, true);
        }
        if (input.eligibleRoutes().isEmpty()) {
            return decision(procedure.hasShelterProcedure() ? GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE
                            : GuidanceOutcome.HUMAN_RESPONSE_REQUIRED,
                    "R50_NO_SAFE_ROUTE",
                    "No eligible route exists after the safety filter", warnings, false);
        }
        return decision(GuidanceOutcome.HUMAN_RESPONSE_REQUIRED, "R90_DEFAULT_UNCERTAIN",
                "The available routes do not satisfy the approved procedure and requirements", warnings, false);
    }

    private boolean requiresPhysicalAssistance(Input input) {
        Set<AccessibilityRequirement> requirements = input.occupantRequirements();
        return (requirements.contains(AccessibilityRequirement.DESIGNATED_ASSISTANCE)
                || requirements.contains(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE)
                || requirements.contains(AccessibilityRequirement.MOBILITY_ASSISTANCE))
                && input.approvedProcedure().physicalAssistanceRequired();
    }

    private boolean hasEligibleRefuge(Input input) {
        return input.eligibleRoutes().stream()
                .anyMatch(route -> route.destinationType() == NavigationNodeType.REFUGE_AREA);
    }

    private boolean hasAccessibleRoute(Input input) {
        return input.eligibleRoutes().stream()
                .anyMatch(route -> route.accessible() && !route.requiresAssistance());
    }

    private List<String> warnings(Input input) {
        java.util.LinkedHashSet<String> warnings = new java.util.LinkedHashSet<>();
        warnings.add(SUPPLEMENT_NOTICE);
        if (input.activationSource() == ActivationSource.SIMULATED_FIRE_ALARM) {
            warnings.add("SIMULATED: this event was generated for demonstration, not real hardware detection.");
        }
        if (!input.activeHazards().isEmpty()) {
            warnings.add("Active hazards are included in the route calculation.");
        }
        if (input.locationProvenance() != null && input.locationProvenance() != LocationProvenance.LIVE) {
            warnings.add("Location is " + input.locationProvenance() + ", not live positioning.");
        }
        return List.copyOf(warnings);
    }

    private Decision decision(GuidanceOutcome outcome, String ruleId, String reason,
                              List<String> warnings, boolean routeRequired) {
        return new Decision(outcome, ruleId, reason, warnings, routeRequired);
    }

    /** Immutable view of everything the rules are allowed to consider. */
    public record Input(
            IncidentType incidentType,
            SeverityLevel severity,
            ActivationSource activationSource,
            Long buildingId,
            Long floorId,
            boolean approvedPlanAvailable,
            Set<AccessibilityRequirement> occupantRequirements,
            boolean designatedAssistant,
            LocationProvenance locationProvenance,
            Long resolvedStartNodeId,
            List<ActiveHazard> activeHazards,
            ProcedureSnapshot approvedProcedure,
            List<RouteSummary> eligibleRoutes
    ) {
        public Input {
            occupantRequirements = occupantRequirements == null ? Set.of() : Set.copyOf(occupantRequirements);
            activeHazards = activeHazards == null ? List.of() : List.copyOf(activeHazards);
            eligibleRoutes = eligibleRoutes == null ? List.of() : List.copyOf(eligibleRoutes);
        }
    }

    /** Only approved procedure content is exposed to the engine; no free-form client text. */
    public record ProcedureSnapshot(
            String contentSha256,
            boolean evacuationProhibited,
            boolean physicalAssistanceRequired,
            boolean refugeRequiredWhileAwaitingAssistance,
            boolean hasShelterProcedure,
            String approvedInstructions,
            String refugeProcedureText,
            String shelterProcedureText
    ) {
    }

    public record ActiveHazard(HazardType hazardType, Long nodeId, Long edgeId) {
    }

    public record RouteSummary(
            Long destinationNodeId,
            NavigationNodeType destinationType,
            double distanceMeters,
            boolean accessible,
            boolean requiresAssistance
    ) {
    }

    public record Decision(
            GuidanceOutcome outcome,
            String ruleId,
            String reason,
            List<String> warnings,
            boolean routeRequired
    ) {
        public Decision {
            Objects.requireNonNull(outcome, "outcome");
            Objects.requireNonNull(ruleId, "ruleId");
            reason = reason == null ? "" : reason;
            warnings = warnings == null ? List.of() : List.copyOf(warnings);
        }
    }
}
