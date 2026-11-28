package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.response.AccessibleFormatResponse;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Deterministic transformer (no external model call). It never adds routes, safety claims or
 * new locations: it only rephrases sentences from the approved instruction and
 * lays them out in accessible formats.
 */
@Component
public class DeterministicInstructionTransformer {

    public record InstructionFormats(
            String simplified,
            List<String> steps,
            String audioReadyText,
            List<AccessibleFormatResponse> alternatives
    ) {
    }

    private static final String NO_APPROVED_TEXT =
            "No approved instruction has been published for this building. Follow instructions from on-site emergency staff.";

    public InstructionFormats transform(String approvedInstruction) {
        String source = approvedInstruction == null ? "" : approvedInstruction.trim();
        String simplified = simplify(source);
        if (simplified.isBlank()) {
            simplified = NO_APPROVED_TEXT;
        }
        simplified = simplifyPunctuation(simplified);

        List<String> parsedSteps = Arrays.stream(simplified.split("(?<=[.!?])\\s+"))
                .map(String::trim)
                .filter(step -> !step.isBlank())
                .toList();
        List<String> steps = parsedSteps.isEmpty() ? List.of(NO_APPROVED_TEXT) : parsedSteps;

        String audioReadyText = IntStream.range(0, steps.size())
                .mapToObj(index -> "Step " + (index + 1) + ". " + steps.get(index))
                .collect(Collectors.joining(" "));
        String numberedSteps = IntStream.range(0, steps.size())
                .mapToObj(index -> (index + 1) + ". " + steps.get(index))
                .collect(Collectors.joining("\n"));

        List<AccessibleFormatResponse> alternatives = List.of(
                new AccessibleFormatResponse("EASY_READ", "Easy read",
                        steps.stream().map(step -> "• " + step).collect(Collectors.joining("\n"))),
                new AccessibleFormatResponse("VISUAL_STEPS", "Visual step list", numberedSteps),
                new AccessibleFormatResponse("AUDIO_SCRIPT", "Audio-ready script", audioReadyText),
                new AccessibleFormatResponse("SHORT_LINES", "Short lines", String.join("\n", steps))
        );
        return new InstructionFormats(simplified, steps, audioReadyText, alternatives);
    }

    private String simplify(String text) {
        // Demo provenance is metadata, not part of the approved instruction being rephrased.
        // The original label remains visible as the approved source in the UI and API response.
        String value = text.replaceFirst("(?i)^SIMULATED\\s*/\\s*UNVERIFIED(?:\\s+demo\\s+data\\s+for\\s+[^.]+)?\\s*", "")
                .replaceFirst("^[\\s—–-]+", "");
        value = value.replaceAll("(?i)Proceed to the designated refuge area", "Go to the marked waiting area");
        value = value.replaceAll("(?i)and await assistance from the emergency response team",
                ". Stay there. The emergency team will help you");
        value = value.replaceAll("(?i)Exit, refuge and assembly point labels are illustrative only\\.",
                "Exit, refuge and assembly point labels are examples only.");
        value = value.replaceAll("(?i)\\bVerify all locations with the building warden before using this information\\.",
                "Check all locations with the building warden before using this information.");

        // Conservative general replacements for approved text with different wording.
        value = value.replaceAll("(?i)\\bemergency response team\\b", "emergency team");
        value = value.replaceAll("(?i)\\bdesignated refuge area\\b", "marked waiting area");
        value = value.replaceAll("(?i)\\bawait assistance\\b", "wait for help");
        value = value.replaceAll("(?i)\\bproceed to\\b", "go to");
        value = value.replaceAll("(?i)\\butilize\\b", "use");
        value = value.replaceAll("(?i)\\bprior to\\b", "before");
        value = value.replaceAll("(?i)\\bassistance\\b", "help");
        value = value.replaceAll("(?i)\\billustrative\\b", "example");
        return value.trim();
    }

    private String simplifyPunctuation(String text) {
        return text.replaceAll("\\s+", " ")
                .replaceAll("\\s+([.!?])", "$1")
                .replaceAll("([.!?])\\s*([.!?])+", "$1")
                .trim();
    }

    /**
     * Exposed for tests and for the LLM safety gate so both paths use the same
     * plain-language conventions.
     */
    String plainLanguagePreview(String approvedInstruction) {
        return simplify(approvedInstruction == null ? "" : approvedInstruction.trim()).toLowerCase(Locale.ROOT);
    }
}
