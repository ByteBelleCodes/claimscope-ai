package com.claimscope.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "triage_reports")
public class TriageReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "claim_id", nullable = false, unique = true)
    private Claim claim;

    @Column(name = "idempotency_key", nullable = false, length = 80)
    private String idempotencyKey;

    @Column(name = "severity_score", nullable = false)
    private Integer severityScore;

    @Column(name = "severity_level", nullable = false, length = 20)
    private String severityLevel;

    @Column(name = "fraud_risk_score", nullable = false)
    private Integer fraudRiskScore;

    @Column(name = "fraud_risk_level", nullable = false, length = 20)
    private String fraudRiskLevel;

    @Column(name = "recommended_action", nullable = false, length = 40)
    private String recommendedAction;

    @Column(name = "coverage_status", nullable = false, length = 40)
    private String coverageStatus;

    @Column(name = "coverage_gaps_json", nullable = false, columnDefinition = "TEXT")
    private String coverageGapsJson = "[]";

    @Column(name = "red_flags_json", nullable = false, columnDefinition = "TEXT")
    private String redFlagsJson = "[]";

    @Column(name = "citations_json", nullable = false, columnDefinition = "TEXT")
    private String citationsJson = "[]";

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(nullable = false, length = 60)
    private String provider;

    @Column(name = "processed_at", nullable = false)
    private OffsetDateTime processedAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public Claim getClaim() { return claim; }
    public void setClaim(Claim claim) { this.claim = claim; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public Integer getSeverityScore() { return severityScore; }
    public void setSeverityScore(Integer severityScore) { this.severityScore = severityScore; }
    public String getSeverityLevel() { return severityLevel; }
    public void setSeverityLevel(String severityLevel) { this.severityLevel = severityLevel; }
    public Integer getFraudRiskScore() { return fraudRiskScore; }
    public void setFraudRiskScore(Integer fraudRiskScore) { this.fraudRiskScore = fraudRiskScore; }
    public String getFraudRiskLevel() { return fraudRiskLevel; }
    public void setFraudRiskLevel(String fraudRiskLevel) { this.fraudRiskLevel = fraudRiskLevel; }
    public String getRecommendedAction() { return recommendedAction; }
    public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    public String getCoverageStatus() { return coverageStatus; }
    public void setCoverageStatus(String coverageStatus) { this.coverageStatus = coverageStatus; }
    public String getCoverageGapsJson() { return coverageGapsJson; }
    public void setCoverageGapsJson(String coverageGapsJson) { this.coverageGapsJson = coverageGapsJson; }
    public String getRedFlagsJson() { return redFlagsJson; }
    public void setRedFlagsJson(String redFlagsJson) { this.redFlagsJson = redFlagsJson; }
    public String getCitationsJson() { return citationsJson; }
    public void setCitationsJson(String citationsJson) { this.citationsJson = citationsJson; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public OffsetDateTime getProcessedAt() { return processedAt; }
    public void setProcessedAt(OffsetDateTime processedAt) { this.processedAt = processedAt; }
}
