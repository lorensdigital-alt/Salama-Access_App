package com.salamaaccess.backend.service;

import com.salamaaccess.backend.dto.response.AccessibleInstructionsResponse;
import com.salamaaccess.backend.entity.Building;
import com.salamaaccess.backend.exception.ResourceNotFoundException;
import com.salamaaccess.backend.repository.BuildingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Creates accessible communication formats from persisted, approved building
 * instructions. Client-supplied instruction text is intentionally not accepted.
 */
@Service
public class AiInstructionService {

    private static final String SAFETY_NOTICE =
            "AI-assisted formats are generated from the approved building note. They do not replace "
                    + "on-site instructions, do not identify safe areas and do not define evacuation routes.";

    private final BuildingRepository buildingRepository;
    private final DeterministicInstructionTransformer transformer;
    private final LlmInstructionClient llmClient;

    public AiInstructionService(BuildingRepository buildingRepository,
                                DeterministicInstructionTransformer transformer,
                                LlmInstructionClient llmClient) {
        this.buildingRepository = buildingRepository;
        this.transformer = transformer;
        this.llmClient = llmClient;
    }

    @Transactional(readOnly = true)
    public AccessibleInstructionsResponse transform(Long buildingId) {
        Building building = buildingRepository.findById(buildingId)
                .orElseThrow(() -> new ResourceNotFoundException("Building", buildingId));
        String approved = building.getEvacuationInformation() == null
                ? ""
                : building.getEvacuationInformation().trim();

        DeterministicInstructionTransformer.InstructionFormats formats = transformer.transform(approved);
        String simplified = formats.simplified();
        boolean fallbackUsed = true;

        if (!approved.isBlank()) {
            Optional<String> suggestion = llmClient.simplify(approved);
            if (suggestion.isPresent() && AiOutputValidator.isSafeRephrase(suggestion.get(), approved)) {
                simplified = suggestion.get().trim();
                fallbackUsed = false;
            }
        }

        // Step, audio and alternative formats always come from the approved source,
        // never from unverified extra wording returned by the model.
        return new AccessibleInstructionsResponse(
                building.getId(),
                building.getName(),
                approved,
                true,
                "AI-assisted format · generated from approved instructions",
                simplified,
                formats.steps(),
                formats.audioReadyText(),
                formats.alternatives(),
                fallbackUsed ? "deterministic-fallback" : "llm-validated",
                fallbackUsed,
                Instant.now(),
                SAFETY_NOTICE
        );
    }
}
