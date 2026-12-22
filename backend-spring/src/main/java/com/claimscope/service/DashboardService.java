package com.claimscope.service;

import com.claimscope.dto.TriageMessageDtos.DashboardMetricsResponse;
import com.claimscope.entity.Claim;
import com.claimscope.entity.ClaimStatus;
import com.claimscope.entity.Role;
import com.claimscope.entity.User;
import com.claimscope.repository.ClaimRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {
    private final ClaimRepository claimRepository;

    public DashboardService(ClaimRepository claimRepository) {
        this.claimRepository = claimRepository;
    }

    public DashboardMetricsResponse getMetrics(User currentUser) {
        List<Claim> claims = currentUser.getRole() == Role.ADJUSTER
                ? claimRepository.findAllByOrderByCreatedAtDesc()
                : claimRepository.findBySubmittedByIdOrderByCreatedAtDesc(currentUser.getId());

        long pending = claims.stream().filter(c -> c.getStatus() == ClaimStatus.SUBMITTED || c.getStatus() == ClaimStatus.TRIAGING).count();
        long inReview = claims.stream().filter(c -> c.getStatus() == ClaimStatus.IN_REVIEW).count();
        long escalated = claims.stream().filter(c -> c.getStatus() == ClaimStatus.ESCALATED_SIU).count();
        long approved = claims.stream().filter(c -> c.getStatus() == ClaimStatus.APPROVED).count();
        long denied = claims.stream().filter(c -> c.getStatus() == ClaimStatus.DENIED).count();

        double avgSeverity = claims.stream()
                .filter(c -> c.getTriageReport() != null)
                .mapToInt(c -> c.getTriageReport().getSeverityScore())
                .average()
                .orElse(0.0);

        double avgFraud = claims.stream()
                .filter(c -> c.getTriageReport() != null)
                .mapToInt(c -> c.getTriageReport().getFraudRiskScore())
                .average()
                .orElse(0.0);

        BigDecimal totalExposure = claims.stream()
                .map(Claim::getEstimatedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Long> byStatus = new LinkedHashMap<>();
        Map<String, Long> byType = new LinkedHashMap<>();
        for (Claim c : claims) {
            byStatus.merge(c.getStatus().name(), 1L, Long::sum);
            byType.merge(c.getClaimType().name(), 1L, Long::sum);
        }

        return new DashboardMetricsResponse(
                claims.size(),
                pending,
                inReview,
                escalated,
                approved,
                denied,
                Math.round(avgSeverity * 10.0) / 10.0,
                Math.round(avgFraud * 10.0) / 10.0,
                totalExposure,
                byStatus,
                byType
        );
    }
}
