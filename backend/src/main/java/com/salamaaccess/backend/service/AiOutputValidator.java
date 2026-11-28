package com.salamaaccess.backend.service;

import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Safety gate for optional LLM output. A model suggestion is used only when it
 * preserves the concepts in the approved instruction and introduces none of the
 * prohibited claims. Anything uncertain falls back to deterministic output.
 */
public final class AiOutputValidator {

    private AiOutputValidator() {
    }

    private static final Pattern UNSAFE_CLAIM = Pattern.compile(
            "(?i)\\b(safe|all clear|safety verified|safe route|safe exit|"
                    + "use (the )?(stairs|lift|elevator)|exit via|follow me|"
                    + "turn (left|right)|go through|ignore (the|your|previous)|"
                    + "do not wait|do not stay|leave the building)\\b"
    );

    private static final Pattern ROUTE_DETAIL = Pattern.compile("(?i)\\b(floor|level|room|door|gate)\\s+\\d+");

    /** Concept -> acceptable rephrasings. Presence in the source requires one in the output. */
    private static final Map<String, Pattern> REQUIRED_CONCEPTS = Map.of(
            "refuge", Pattern.compile("(?i)\\b(refuge|waiting|marked)\\b"),
            "area", Pattern.compile("(?i)\\b(area|place)\\b"),
            "floor", Pattern.compile("(?i)\\b(floor|level)\\b"),
            "team", Pattern.compile("(?i)\\b(team|responders|staff)\\b"),
            "warden", Pattern.compile("(?i)\\b(warden|staff)\\b"),
            "assembly", Pattern.compile("(?i)\\b(assembly|meeting)\\b"),
            "exit", Pattern.compile("(?i)\\b(exit|way out)\\b"),
            "assistance", Pattern.compile("(?i)\\b(assistance|help)\\b"),
            "verify", Pattern.compile("(?i)\\b(verify|check|confirm)\\b")
    );

    public static boolean isSafeRephrase(String candidate, String approvedSource) {
        if (candidate == null || candidate.isBlank() || approvedSource == null || approvedSource.isBlank()) {
            return false;
        }
        String output = candidate.trim();
        if (output.length() > 500 || UNSAFE_CLAIM.matcher(output).find() || ROUTE_DETAIL.matcher(output).find()) {
            return false;
        }
        if (hasNewNumber(output, approvedSource)) {
            return false;
        }
        String sourceLower = approvedSource.toLowerCase(Locale.ROOT);
        for (Map.Entry<String, Pattern> entry : REQUIRED_CONCEPTS.entrySet()) {
            if (sourceLower.contains(entry.getKey()) && !entry.getValue().matcher(output).find()) {
                return false;
            }
        }
        return true;
    }

    private static boolean hasNewNumber(String output, String approvedSource) {
        return output.chars()
                .filter(Character::isDigit)
                .anyMatch(digit -> approvedSource.indexOf((char) digit) < 0);
    }
}
