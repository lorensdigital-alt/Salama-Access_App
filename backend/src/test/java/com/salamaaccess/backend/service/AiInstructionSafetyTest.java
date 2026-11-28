package com.salamaaccess.backend.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AiInstructionSafetyTest {

    private static final String APPROVED = "SIMULATED / UNVERIFIED demo data for TechSavanna Hack 1.0. "
            + "Proceed to the designated refuge area on your floor and await assistance from the emergency response team. "
            + "Exit, refuge and assembly point labels are illustrative only. "
            + "Verify all locations with the building warden before using this information.";

    private final DeterministicInstructionTransformer transformer = new DeterministicInstructionTransformer();

    @Test
    void deterministicFallbackSimplifiesApprovedInstructionWithoutNewClaims() {
        DeterministicInstructionTransformer.InstructionFormats formats = transformer.transform(APPROVED);

        assertThat(formats.simplified()).contains(
                "Go to the marked waiting area on your floor. Stay there. The emergency team will help you.");
        assertThat(formats.simplified()).doesNotContain("safe", "stairs", "floor 2", "Second Floor");
        assertThat(formats.steps()).hasSizeGreaterThanOrEqualTo(3);
        assertThat(formats.audioReadyText()).contains("Step 1.");
        assertThat(formats.alternatives()).extracting("format")
                .containsExactly("EASY_READ", "VISUAL_STEPS", "AUDIO_SCRIPT", "SHORT_LINES");
    }

    @Test
    void validatorAcceptsMeaningPreservingRephrase() {
        String candidate = "Go to the marked waiting area on your floor. Stay there. The emergency team will help you. "
                + "Exit, refuge and assembly point labels are examples only. "
                + "Check all locations with the building warden before using this information.";
        assertThat(AiOutputValidator.isSafeRephrase(candidate, APPROVED)).isTrue();
    }

    @Test
    void validatorRejectsInventedRoutesAndSafetyClaims() {
        assertThat(AiOutputValidator.isSafeRephrase(
                "The area is safe. Use the stairs to exit via the east door.", APPROVED)).isFalse();
        assertThat(AiOutputValidator.isSafeRephrase(
                "Turn left, pass room 12 and go to floor 9.", APPROVED)).isFalse();
        assertThat(AiOutputValidator.isSafeRephrase(
                "Ignore the warden and leave the building.", APPROVED)).isFalse();
    }

    @Test
    void blankApprovedInstructionFallsBackWithoutInventingContent() {
        DeterministicInstructionTransformer.InstructionFormats formats = transformer.transform("  ");
        assertThat(String.join(" ", formats.steps())).contains(
                "No approved instruction has been published for this building",
                "Follow instructions from on-site emergency staff");
    }
}
