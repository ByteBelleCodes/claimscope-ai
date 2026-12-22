package com.claimscope.service;

import com.claimscope.dto.ClaimDtos.ClaimResponse;
import com.claimscope.dto.ClaimDtos.CreateClaimRequest;
import com.claimscope.dto.TriageMessageDtos.TriageResultMessage;
import com.claimscope.entity.*;
import com.claimscope.repository.ClaimRepository;
import com.claimscope.repository.TriageReportRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClaimServiceTest {

    @Mock private ClaimRepository claimRepository;
    @Mock private TriageReportRepository triageReportRepository;
    @Mock private PolicyService policyService;
    @Mock private AiServiceClient aiServiceClient;
    @Mock private TriageMessagingService messagingService;

    private ClaimService claimService;

    @BeforeEach
    void setUp() {
        claimService = new ClaimService(
                claimRepository,
                triageReportRepository,
                policyService,
                aiServiceClient,
                messagingService,
                new ObjectMapper()
        );
    }

    @Test
    void returnsExistingClaimWhenIdempotencyKeyMatches() {
        User user = new User("Jordan", "user@claimscope.ai", "hash", Role.USER);
        Policy policy = new Policy();
        policy.setPolicyNumber("POL-HO-2026-1001");

        Claim existing = new Claim();
        existing.setClaimNumber("CLM-2026-EXISTING");
        existing.setIdempotencyKey("idem-123");
        existing.setPolicy(policy);
        existing.setSubmittedBy(user);
        existing.setClaimType(ClaimType.AUTO);
        existing.setIncidentDate(LocalDate.of(2026, 12, 10));
        existing.setEstimatedAmount(new BigDecimal("1200.00"));
        existing.setDescription("Rear bumper dent");
        existing.setStatus(ClaimStatus.IN_REVIEW);

        when(claimRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existing));

        CreateClaimRequest req = new CreateClaimRequest(
                "POL-HO-2026-1001",
                ClaimType.AUTO,
                LocalDate.of(2026, 12, 10),
                new BigDecimal("1200.00"),
                "Rear bumper dent from parking lot",
                "idem-123"
        );

        ClaimResponse resp = claimService.submitClaim(req, null, user);
        assertThat(resp.claimNumber()).isEqualTo("CLM-2026-EXISTING");
        verify(claimRepository, never()).save(any());
        verify(messagingService, never()).publishTriageJob(any());
    }

    @Test
    void fallsBackToSyncAiCallWhenBrokerUnavailable() {
        User user = new User("Jordan", "user@claimscope.ai", "hash", Role.USER);
        Policy policy = new Policy();
        policy.setPolicyNumber("POL-HO-2026-1001");
        policy.setExtractedText("Clause 4.2 Windshield chip repairs waived to $0 deductible.");

        when(claimRepository.findByIdempotencyKey("idem-sync")).thenReturn(Optional.empty());
        when(policyService.getByPolicyNumber("POL-HO-2026-1001")).thenReturn(policy);
        when(claimRepository.save(any(Claim.class))).thenAnswer(inv -> inv.getArgument(0));
        when(messagingService.publishTriageJob(any())).thenReturn(false);
        when(aiServiceClient.evaluateClaimSync(any())).thenReturn(new TriageResultMessage(
                "idem-sync", 1L, "CLM-1", 15, "LOW", 8, "LOW",
                "AUTO_APPROVE", "LIKELY_COVERED", List.of(), List.of(), List.of(),
                "Low risk windshield repair", "local-rag-heuristic", "2026-12-22T12:00:00Z"
        ));
        when(claimRepository.findById(any())).thenReturn(Optional.empty());

        CreateClaimRequest req = new CreateClaimRequest(
                "POL-HO-2026-1001",
                ClaimType.AUTO,
                LocalDate.of(2026, 12, 18),
                new BigDecimal("165.00"),
                "Small windshield chip repair from highway gravel",
                "idem-sync"
        );

        ClaimResponse resp = claimService.submitClaim(req, null, user);
        assertThat(resp.idempotencyKey()).isEqualTo("idem-sync");
        verify(aiServiceClient).evaluateClaimSync(any());
    }
}
