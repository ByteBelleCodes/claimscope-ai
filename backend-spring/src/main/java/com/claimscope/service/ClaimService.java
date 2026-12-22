package com.claimscope.service;

import com.claimscope.dto.ClaimDtos.*;
import com.claimscope.dto.QaDtos.PolicyCitationDto;
import com.claimscope.dto.TriageMessageDtos.TriageJobMessage;
import com.claimscope.dto.TriageMessageDtos.TriageResultMessage;
import com.claimscope.entity.*;
import com.claimscope.exception.ResourceNotFoundException;
import com.claimscope.repository.ClaimRepository;
import com.claimscope.repository.TriageReportRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class ClaimService {
    private static final Logger log = LoggerFactory.getLogger(ClaimService.class);

    private final ClaimRepository claimRepository;
    private final TriageReportRepository triageReportRepository;
    private final PolicyService policyService;
    private final AiServiceClient aiServiceClient;
    private final TriageMessagingService messagingService;
    private final ObjectMapper objectMapper;

    public ClaimService(
            ClaimRepository claimRepository,
            TriageReportRepository triageReportRepository,
            PolicyService policyService,
            AiServiceClient aiServiceClient,
            @Lazy TriageMessagingService messagingService,
            ObjectMapper objectMapper
    ) {
        this.claimRepository = claimRepository;
        this.triageReportRepository = triageReportRepository;
        this.policyService = policyService;
        this.aiServiceClient = aiServiceClient;
        this.messagingService = messagingService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ClaimResponse submitClaim(CreateClaimRequest request, String headerIdempotencyKey, User user) {
        String idempKey = resolveIdempotencyKey(request.idempotencyKey(), headerIdempotencyKey);
        Optional<Claim> existing = claimRepository.findByIdempotencyKey(idempKey);
        if (existing.isPresent()) {
            log.info("Returning existing claim for idempotencyKey={}", idempKey);
            return toResponse(existing.get());
        }

        Policy policy = policyService.getByPolicyNumber(request.policyNumber());

        Claim claim = new Claim();
        claim.setClaimNumber(generateClaimNumber());
        claim.setIdempotencyKey(idempKey);
        claim.setPolicy(policy);
        claim.setSubmittedBy(user);
        claim.setClaimType(request.claimType());
        claim.setIncidentDate(request.incidentDate());
        claim.setEstimatedAmount(request.estimatedAmount());
        claim.setDescription(request.description().trim());
        claim.setStatus(ClaimStatus.TRIAGING);
        claim = claimRepository.save(claim);

        TriageJobMessage job = new TriageJobMessage(
                claim.getIdempotencyKey(),
                claim.getId(),
                claim.getClaimNumber(),
                policy.getId(),
                policy.getPolicyNumber(),
                claim.getClaimType().name(),
                claim.getIncidentDate().toString(),
                claim.getEstimatedAmount(),
                claim.getDescription(),
                policy.getExtractedText(),
                1
        );

        boolean queued = messagingService.publishTriageJob(job);
        if (!queued) {
            // Resilient sync fallback when broker is disabled or temporarily unavailable
            try {
                TriageResultMessage result = aiServiceClient.evaluateClaimSync(job);
                applyTriageResult(result);
                claim = claimRepository.findById(claim.getId()).orElse(claim);
            } catch (Exception ex) {
                log.warn("AI sync fallback failed for claim={}: {}", claim.getClaimNumber(), ex.getMessage());
                claim.setStatus(ClaimStatus.IN_REVIEW);
                claim = claimRepository.save(claim);
            }
        }

        return toResponse(claim);
    }

    @Transactional
    public void applyTriageResult(TriageResultMessage result) {
        if (result.idempotencyKey() != null &&
                triageReportRepository.findByIdempotencyKey(result.idempotencyKey()).isPresent()) {
            log.info("Ignoring duplicate triage result idempotencyKey={}", result.idempotencyKey());
            return;
        }

        Claim claim = claimRepository.findById(result.claimId())
                .orElseThrow(() -> new ResourceNotFoundException("Claim not found for triage result: " + result.claimId()));

        TriageReport report = triageReportRepository.findByClaimId(claim.getId()).orElseGet(TriageReport::new);
        report.setClaim(claim);
        report.setIdempotencyKey(result.idempotencyKey() != null ? result.idempotencyKey() : claim.getIdempotencyKey());
        report.setSeverityScore(result.severityScore());
        report.setSeverityLevel(result.severityLevel());
        report.setFraudRiskScore(result.fraudRiskScore());
        report.setFraudRiskLevel(result.fraudRiskLevel());
        report.setRecommendedAction(result.recommendedAction());
        report.setCoverageStatus(result.coverageStatus());
        report.setCoverageGapsJson(writeJson(result.coverageGaps()));
        report.setRedFlagsJson(writeJson(result.redFlags()));
        report.setCitationsJson(writeJson(result.policyCitations()));
        report.setSummary(result.summary());
        report.setProvider(result.provider());
        report.setProcessedAt(OffsetDateTime.now());
        triageReportRepository.save(report);

        ClaimStatus nextStatus = switch (result.recommendedAction()) {
            case "SIU_ESCALATION" -> ClaimStatus.ESCALATED_SIU;
            case "AUTO_APPROVE" -> ClaimStatus.APPROVED;
            default -> ClaimStatus.IN_REVIEW;
        };
        claim.setStatus(nextStatus);
        claim.setTriageReport(report);
        claimRepository.save(claim);
    }

    public List<ClaimResponse> listClaims(User currentUser) {
        List<Claim> claims = currentUser.getRole() == Role.ADJUSTER
                ? claimRepository.findAllByOrderByCreatedAtDesc()
                : claimRepository.findBySubmittedByIdOrderByCreatedAtDesc(currentUser.getId());
        return claims.stream().map(this::toResponse).toList();
    }

    public ClaimResponse getClaimById(Long id, User currentUser) {
        Claim claim = claimRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Claim not found: " + id));
        if (currentUser.getRole() != Role.ADJUSTER && !claim.getSubmittedBy().getId().equals(currentUser.getId())) {
            throw new ResourceNotFoundException("Claim not found: " + id);
        }
        return toResponse(claim);
    }

    @Transactional
    public ClaimResponse updateStatus(Long id, UpdateClaimStatusRequest request) {
        Claim claim = claimRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Claim not found: " + id));
        claim.setStatus(request.status());
        if (request.adjusterNotes() != null) {
            claim.setAdjusterNotes(request.adjusterNotes().trim());
        }
        return toResponse(claimRepository.save(claim));
    }

    private ClaimResponse toResponse(Claim c) {
        TriageReportResponse reportDto = null;
        if (c.getTriageReport() != null) {
            TriageReport r = c.getTriageReport();
            reportDto = new TriageReportResponse(
                    r.getSeverityScore(),
                    r.getSeverityLevel(),
                    r.getFraudRiskScore(),
                    r.getFraudRiskLevel(),
                    r.getRecommendedAction(),
                    r.getCoverageStatus(),
                    readStringList(r.getCoverageGapsJson()),
                    readStringList(r.getRedFlagsJson()),
                    readCitations(r.getCitationsJson()),
                    r.getSummary(),
                    r.getProvider(),
                    r.getProcessedAt()
            );
        }
        return new ClaimResponse(
                c.getId(),
                c.getClaimNumber(),
                c.getIdempotencyKey(),
                c.getPolicy().getPolicyNumber(),
                c.getSubmittedBy().getEmail(),
                c.getSubmittedBy().getFullName(),
                c.getClaimType(),
                c.getIncidentDate(),
                c.getEstimatedAmount(),
                c.getDescription(),
                c.getStatus(),
                c.getAdjusterNotes(),
                reportDto,
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }

    private String resolveIdempotencyKey(String bodyKey, String headerKey) {
        if (headerKey != null && !headerKey.isBlank()) return headerKey.trim();
        if (bodyKey != null && !bodyKey.isBlank()) return bodyKey.trim();
        return UUID.randomUUID().toString();
    }

    private String generateClaimNumber() {
        return "CLM-" + OffsetDateTime.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value != null ? value : Collections.emptyList());
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> readStringList(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private List<PolicyCitationDto> readCitations(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }
}
