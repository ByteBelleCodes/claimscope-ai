package com.claimscope.dto;

import com.claimscope.entity.ClaimStatus;
import com.claimscope.entity.ClaimType;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class ClaimDtos {
    private ClaimDtos() {}

    public record CreateClaimRequest(
            @NotBlank String policyNumber,
            @NotNull ClaimType claimType,
            @NotNull LocalDate incidentDate,
            @NotNull @DecimalMin("0.01") BigDecimal estimatedAmount,
            @NotBlank @Size(min = 10, max = 4000) String description,
            String idempotencyKey
    ) {}

    public record UpdateClaimStatusRequest(
            @NotNull ClaimStatus status,
            @Size(max = 2000) String adjusterNotes
    ) {}

    public record TriageReportResponse(
            int severityScore,
            String severityLevel,
            int fraudRiskScore,
            String fraudRiskLevel,
            String recommendedAction,
            String coverageStatus,
            List<String> coverageGaps,
            List<String> redFlags,
            List<QaDtos.PolicyCitationDto> policyCitations,
            String summary,
            String provider,
            OffsetDateTime processedAt
    ) {}

    public record ClaimResponse(
            Long id,
            String claimNumber,
            String idempotencyKey,
            String policyNumber,
            String submittedByEmail,
            String submittedByName,
            ClaimType claimType,
            LocalDate incidentDate,
            BigDecimal estimatedAmount,
            String description,
            ClaimStatus status,
            String adjusterNotes,
            TriageReportResponse triageReport,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {}
}
