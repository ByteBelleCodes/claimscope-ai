package com.claimscope.dto;

import java.time.OffsetDateTime;

public final class PolicyDtos {
    private PolicyDtos() {}

    public record PolicyResponse(
            Long id,
            String policyNumber,
            String policyholderName,
            String lineOfBusiness,
            String filename,
            int chunkCount,
            OffsetDateTime createdAt
    ) {}

    public record AiIngestResponse(
            String policyNumber,
            String filename,
            int chunkCount,
            int pageCount,
            String extractedText,
            String preview
    ) {}
}
