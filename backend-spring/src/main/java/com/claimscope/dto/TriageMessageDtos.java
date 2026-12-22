package com.claimscope.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public final class TriageMessageDtos {
    private TriageMessageDtos() {}

    public record TriageJobMessage(
            String idempotencyKey,
            Long claimId,
            String claimNumber,
            Long policyId,
            String policyNumber,
            String claimType,
            String incidentDate,
            BigDecimal estimatedAmount,
            String description,
            String policyText,
            int attempt
    ) {}

    public record TriageResultMessage(
            String idempotencyKey,
            Long claimId,
            String claimNumber,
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
            String processedAt
    ) {}

    public record DashboardMetricsResponse(
            long totalClaims,
            long pendingTriage,
            long inReview,
            long escalatedSiu,
            long approved,
            long denied,
            double averageSeverityScore,
            double averageFraudRiskScore,
            BigDecimal totalEstimatedExposure,
            Map<String, Long> claimsByStatus,
            Map<String, Long> claimsByType
    ) {}
}
