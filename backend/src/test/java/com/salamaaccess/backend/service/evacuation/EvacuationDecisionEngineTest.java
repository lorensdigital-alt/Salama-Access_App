package com.salamaaccess.backend.service.evacuation;

import com.salamaaccess.backend.enums.AccessibilityRequirement;
import com.salamaaccess.backend.enums.ActivationSource;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.LocationProvenance;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.SeverityLevel;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class EvacuationDecisionEngineTest {

    private final EvacuationDecisionEngine engine = new EvacuationDecisionEngine();

    @Test
    void insufficientDataRequiresHumanResponse() {
        EvacuationDecisionEngine.Input input = input(procedure(false, false, false, true),
                List.of(route(true, false, NavigationNodeType.ACCESSIBLE_EXIT)));

        EvacuationDecisionEngine.Decision decision = engine.decide(new EvacuationDecisionEngine.Input(
                input.incidentType(), input.severity(), input.activationSource(), input.buildingId(), input.floorId(),
                false, input.occupantRequirements(), input.designatedAssistant(), input.locationProvenance(),
                input.resolvedStartNodeId(), input.activeHazards(), input.approvedProcedure(), input.eligibleRoutes()));

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.HUMAN_RESPONSE_REQUIRED);
        assertThat(decision.ruleId()).isEqualTo("R00_INSUFFICIENT_DATA");
        assertThat(decision.routeRequired()).isFalse();
    }

    @Test
    void prohibitedEvacuationUsesApprovedShelterProcedure() {
        EvacuationDecisionEngine.Decision decision = engine.decide(input(procedure(true, false, false, true), List.of()));

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE);
        assertThat(decision.ruleId()).isEqualTo("R10_PROHIBITED_ACTION");
    }

    @Test
    void mobilityRequirementsCreateAssistanceOutcomeBeforeRouteSelection() {
        EvacuationDecisionEngine.Input input = new EvacuationDecisionEngine.Input(
                IncidentType.FIRE, SeverityLevel.HIGH, ActivationSource.SIMULATED_FIRE_ALARM,
                1L, 2L, true,
                Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE,
                        AccessibilityRequirement.DESIGNATED_ASSISTANCE),
                true, LocationProvenance.MANUALLY_REPORTED, 10L,
                List.of(new EvacuationDecisionEngine.ActiveHazard(HazardType.FIRE, null, 20L)),
                procedure(false, true, true, true),
                List.of(route(true, false, NavigationNodeType.ACCESSIBLE_EXIT)));

        EvacuationDecisionEngine.Decision decision = engine.decide(input);

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.EVACUATE_WITH_ASSISTANCE);
        assertThat(decision.ruleId()).isEqualTo("R20_ASSISTANCE_REQUIRED");
        assertThat(decision.warnings()).contains(EvacuationDecisionEngine.SUPPLEMENT_NOTICE)
                .anySatisfy(warning -> assertThat(warning).contains("SIMULATED"))
                .anySatisfy(warning -> assertThat(warning).contains("Active hazards"))
                .anySatisfy(warning -> assertThat(warning).contains("MANUALLY_REPORTED"));
    }

    @Test
    void physicalAssistanceWithNoEligibleRouteDoesNotClaimAssistedEvacuation() {
        EvacuationDecisionEngine.Input input = new EvacuationDecisionEngine.Input(
                IncidentType.FIRE, SeverityLevel.HIGH, ActivationSource.SIMULATED_FIRE_ALARM,
                1L, 2L, true, Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE),
                false, LocationProvenance.MANUALLY_REPORTED, 10L,
                List.of(new EvacuationDecisionEngine.ActiveHazard(HazardType.BLOCKAGE, null, 20L)),
                procedure(false, true, true, true), List.of());

        EvacuationDecisionEngine.Decision decision = engine.decide(input);

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE);
        assertThat(decision.ruleId()).isEqualTo("R50_NO_SAFE_ROUTE");
        assertThat(decision.routeRequired()).isFalse();
    }

    @Test
    void refugeProcedureWinsWhenAnEligibleRefugeExists() {
        EvacuationDecisionEngine.Input input = new EvacuationDecisionEngine.Input(
                IncidentType.FIRE, SeverityLevel.HIGH, ActivationSource.MANUAL_ADMIN,
                1L, 2L, true, Set.of(AccessibilityRequirement.WHEELCHAIR_ASSISTANCE),
                false, LocationProvenance.LIVE, 10L, List.of(),
                procedure(false, true, true, true),
                List.of(route(true, true, NavigationNodeType.REFUGE_AREA)));

        EvacuationDecisionEngine.Decision decision = engine.decide(input);

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.MOVE_TO_DESIGNATED_REFUGE);
        assertThat(decision.ruleId()).isEqualTo("R30_REFUGE_PROCEDURE");
    }

    @Test
    void communicationNeedsDoNotTriggerAssistanceOrRefuge() {
        EvacuationDecisionEngine.Input input = new EvacuationDecisionEngine.Input(
                IncidentType.FIRE, SeverityLevel.HIGH, ActivationSource.MANUAL_ADMIN,
                1L, 2L, true, Set.of(AccessibilityRequirement.VISUAL_ALERTS),
                false, LocationProvenance.MANUALLY_REPORTED, 10L, List.of(),
                procedure(false, true, true, true),
                List.of(
                        route(true, false, NavigationNodeType.ACCESSIBLE_EXIT),
                        route(true, true, NavigationNodeType.REFUGE_AREA)));

        EvacuationDecisionEngine.Decision decision = engine.decide(input);

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.EVACUATE_INDEPENDENTLY);
        assertThat(decision.ruleId()).isEqualTo("R40_ACCESSIBLE_ROUTE");
    }

    @Test
    void accessibleRouteProducesIndependentEvacuation() {
        EvacuationDecisionEngine.Decision decision = engine.decide(input(procedure(false, false, false, true),
                List.of(route(true, false, NavigationNodeType.ACCESSIBLE_EXIT))));

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.EVACUATE_INDEPENDENTLY);
        assertThat(decision.ruleId()).isEqualTo("R40_ACCESSIBLE_ROUTE");
        assertThat(decision.routeRequired()).isTrue();
    }

    @Test
    void noEligibleRouteFollowsShelterProcedureWhenAvailable() {
        EvacuationDecisionEngine.Decision decision = engine.decide(input(procedure(false, false, false, true), List.of()));

        assertThat(decision.outcome()).isEqualTo(GuidanceOutcome.FOLLOW_SHELTER_PROCEDURE);
        assertThat(decision.ruleId()).isEqualTo("R50_NO_SAFE_ROUTE");
    }

    @Test
    void identicalInputProducesIdenticalDecision() {
        EvacuationDecisionEngine.Input input = input(procedure(false, false, false, true),
                List.of(route(true, false, NavigationNodeType.EMERGENCY_EXIT)));

        assertThat(engine.decide(input)).isEqualTo(engine.decide(input));
    }

    private EvacuationDecisionEngine.Input input(EvacuationDecisionEngine.ProcedureSnapshot procedure,
                                                 List<EvacuationDecisionEngine.RouteSummary> routes) {
        return new EvacuationDecisionEngine.Input(
                IncidentType.FIRE, SeverityLevel.HIGH, ActivationSource.MANUAL_ADMIN,
                1L, 2L, true, Set.of(), false, LocationProvenance.LIVE, 10L, List.of(), procedure, routes);
    }

    private EvacuationDecisionEngine.ProcedureSnapshot procedure(boolean prohibited, boolean assistance,
                                                                  boolean refuge, boolean shelter) {
        return new EvacuationDecisionEngine.ProcedureSnapshot("hash", prohibited, assistance, refuge, shelter,
                "Approved instructions", refuge ? "Move to refuge" : null, shelter ? "Shelter procedure" : null);
    }

    private EvacuationDecisionEngine.RouteSummary route(boolean accessible, boolean assistance,
                                                        NavigationNodeType destinationType) {
        return new EvacuationDecisionEngine.RouteSummary(20L, destinationType, 12.5, accessible, assistance);
    }
}
