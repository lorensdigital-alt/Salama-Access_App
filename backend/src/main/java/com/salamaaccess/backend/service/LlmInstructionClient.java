package com.salamaaccess.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.salamaaccess.backend.config.AiProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Optional;

/**
 * Thin, server-side OpenAI-compatible chat-completions client. The API key
 * stays in the backend process and is only sent to the configured provider.
 * All failures return empty so the caller can use the deterministic fallback.
 */
@Component
public class LlmInstructionClient {

    private static final Logger log = LoggerFactory.getLogger(LlmInstructionClient.class);
    private static final String SYSTEM_PROMPT = """
            You rewrite one approved emergency instruction in plain language for accessibility.
            Rules: keep the same meaning; never add routes, directions, floor or room numbers,
            safety claims, or medical/fire-safety advice; never tell anyone an area is safe;
            never override qualified fire-safety instructions. Return only the rewritten text,
            at most 300 characters. If uncertain, return the source text unchanged.
            """;

    private final AiProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public LlmInstructionClient(AiProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(properties.timeoutMs() > 0 ? properties.timeoutMs() : 3000))
                .build();
    }

    public Optional<String> simplify(String approvedSource) {
        if (!properties.hasCredentials()) {
            return Optional.empty();
        }
        try {
            ObjectNode payload = objectMapper.createObjectNode();
            payload.put("model", properties.model());
            payload.put("temperature", 0);
            if (properties.maxOutputTokens() > 0) {
                payload.put("max_tokens", properties.maxOutputTokens());
            }
            ArrayNode messages = payload.putArray("messages");
            messages.addObject().put("role", "system").put("content", SYSTEM_PROMPT);
            messages.addObject().put("role", "user").put("content", "Approved instruction:\n" + approvedSource);

            String baseUrl = properties.baseUrl() == null ? "" : properties.baseUrl().replaceAll("/+$", "");
            HttpRequest request = HttpRequest.newBuilder(URI.create(baseUrl + "/chat/completions"))
                    .timeout(Duration.ofMillis(properties.timeoutMs() > 0 ? properties.timeoutMs() : 3000))
                    .header("Authorization", "Bearer " + properties.apiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("AI provider returned status {}; using deterministic fallback", response.statusCode());
                return Optional.empty();
            }
            JsonNode root = objectMapper.readTree(response.body());
            String content = root.path("choices").path(0).path("message").path("content").asText(null);
            return content == null || content.isBlank() ? Optional.empty() : Optional.of(content.trim());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("AI request interrupted; using deterministic fallback");
        } catch (Exception ex) {
            // Never log the request body or key; provider errors must not break the emergency UI.
            log.warn("AI provider unavailable ({}); using deterministic fallback", ex.getClass().getSimpleName());
        }
        return Optional.empty();
    }
}
