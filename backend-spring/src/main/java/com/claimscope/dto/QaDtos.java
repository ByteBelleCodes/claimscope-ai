package com.claimscope.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class QaDtos {
    private QaDtos() {}

    public record PolicyCitationDto(String clause, String excerpt, double relevanceScore) {}

    public record AskRequest(
            @NotBlank String policyNumber,
            @NotBlank @Size(min = 3) String question,
            Integer topK
    ) {}

    public record AiAskPayload(
            String policyNumber,
            String question,
            String policyText,
            int topK
    ) {}

    public record AskResponse(
            String policyNumber,
            String question,
            String answer,
            List<PolicyCitationDto> citations,
            String provider,
            double confidence
    ) {}
}
