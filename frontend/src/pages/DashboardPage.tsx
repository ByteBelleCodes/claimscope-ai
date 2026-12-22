import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { RiskMeter } from "../components/RiskMeter";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Claim, ClaimStatus, DashboardMetrics } from "../types";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, c] = await Promise.all([api.getMetrics(), api.listClaims()]);
      setMetrics(m);
      setClaims(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusChange = async (claimId: number, status: ClaimStatus) => {
    try {
      await api.updateClaimStatus(claimId, status, noteDrafts[claimId]);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update claim status.");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Claims overview</div>
          <h1>{user?.role === "ADJUSTER" ? "Triage queue" : "My claims"}</h1>
          <p className="muted">Live severity scoring, fraud-risk detection, and policy analysis.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadData} disabled={loading}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/></svg>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {metrics && (
        <div className="grid-metrics">
          <div className="metric-card">
            <div className="metric-top"><div className="metric-label">Total claims</div><span className="metric-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 3h9l3 3v15H6z"/><path d="M15 3v4h4M9 11h6M9 15h6"/></svg></span></div>
            <div className="metric-value">{metrics.totalClaims}</div>
            <div className="metric-foot">Across all statuses</div>
          </div>
          <div className="metric-card">
            <div className="metric-top"><div className="metric-label">In review</div><span className="metric-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span></div>
            <div className="metric-value" style={{ color: "#b87924" }}>{metrics.inReview}</div>
            <div className="metric-foot">Awaiting decision</div>
          </div>
          <div className="metric-card">
            <div className="metric-top"><div className="metric-label">SIU escalations</div><span className="metric-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16v.1"/></svg></span></div>
            <div className="metric-value" style={{ color: "#b64a45" }}>{metrics.escalatedSiu}</div>
            <div className="metric-foot">Requires investigation</div>
          </div>
          <div className="metric-card">
            <div className="metric-top"><div className="metric-label">Avg. risk</div><span className="metric-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></span></div>
            <div className="metric-value compact">{metrics.averageSeverityScore} / {metrics.averageFraudRiskScore}</div>
            <div className="metric-foot">Severity / fraud</div>
          </div>
          <div className="metric-card">
            <div className="metric-top"><div className="metric-label">Total exposure</div><span className="metric-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.7-.6-1.7-1-3-1-1.7 0-3 1-3 2.2 0 3.5 6 1.2 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.5-.4-3.3-1.1M12 6v12"/></svg></span></div>
            <div className="metric-value compact">${Number(metrics.totalEstimatedExposure).toLocaleString()}</div>
            <div className="metric-foot">Estimated portfolio value</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card loading-card"><div className="muted">Loading claims…</div></div>
      ) : claims.length === 0 ? (
        <div className="card empty-card">
          <div className="empty-card-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 3h9l3 3v15H6z"/><path d="M15 3v4h4M9 12h6M9 16h4"/></svg>
          </div>
          <h3>No claims yet</h3>
          <p className="muted">Submit a claim to begin automated AI triage.</p>
        </div>
      ) : (
        <div className="claim-list">
          {claims.map((claim) => (
            <div key={claim.id} className="card claim-card">
              <div className="claim-card-main">
              <div className="claim-header">
                <div>
                  <div className="claim-title-row">
                    <strong className="claim-number">{claim.claimNumber}</strong>
                    <StatusBadge status={claim.status} />
                    <span className="badge type-badge">{claim.claimType}</span>
                  </div>
                  <p className="claim-meta">
                    Policy: <strong>{claim.policyNumber}</strong> &bull; Incident: {claim.incidentDate} &bull; Est. $
                    {Number(claim.estimatedAmount).toLocaleString()} &bull; Submitted by {claim.submittedByName}
                  </p>
                </div>

                {claim.triageReport && (
                  <div className="risk-group">
                    <RiskMeter
                      label="Severity"
                      score={claim.triageReport.severityScore}
                      level={claim.triageReport.severityLevel}
                    />
                    <RiskMeter
                      label="Fraud Risk"
                      score={claim.triageReport.fraudRiskScore}
                      level={claim.triageReport.fraudRiskLevel}
                    />
                  </div>
                )}
              </div>

              <p className="claim-description">{claim.description}</p>
              </div>

              {claim.triageReport ? (
                <div className="triage-box">
                  <div className="triage-heading">
                    <strong>AI Triage Summary</strong>
                    <div className="triage-meta">
                      <span>{claim.triageReport.recommendedAction.replace(/_/g, " ")}</span>
                      <span>{claim.triageReport.coverageStatus.replace(/_/g, " ")}</span>
                    </div>
                  </div>
                  <p className="triage-summary">{claim.triageReport.summary}</p>

                  {claim.triageReport.coverageGaps.length > 0 && (
                    <div style={{ marginTop: "0.7rem" }}>
                      <strong style={{ fontSize: "0.82rem", color: "#92400e" }}>Coverage Gaps</strong>
                      <ul className="pill-list">
                        {claim.triageReport.coverageGaps.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {claim.triageReport.redFlags.length > 0 && (
                    <div style={{ marginTop: "0.7rem" }}>
                      <strong style={{ fontSize: "0.82rem", color: "#991b1b" }}>Fraud / Risk Red Flags</strong>
                      <ul className="pill-list">
                        {claim.triageReport.redFlags.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {claim.triageReport.policyCitations.length > 0 && (
                    <div style={{ marginTop: "0.7rem" }}>
                      <strong style={{ fontSize: "0.82rem", color: "#1d4ed8" }}>Policy Citations</strong>
                      {claim.triageReport.policyCitations.map((cit, i) => (
                        <div key={i} className="citation-item">
                          <strong>{cit.clause}</strong> (score {cit.relevanceScore.toFixed(2)}): {cit.excerpt}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="triage-box muted">Queued for asynchronous AI triage via RabbitMQ...</div>
              )}

              {user?.role === "ADJUSTER" && (
                <div className="adjuster-actions">
                  <input
                    placeholder="Add adjuster decision note..."
                    value={noteDrafts[claim.id] ?? claim.adjusterNotes ?? ""}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [claim.id]: e.target.value }))}
                  />
                  <button className="btn btn-success" onClick={() => handleStatusChange(claim.id, "APPROVED")}>
                    Approve
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleStatusChange(claim.id, "ESCALATED_SIU")}>
                    Escalate SIU
                  </button>
                  <button className="btn btn-danger" onClick={() => handleStatusChange(claim.id, "DENIED")}>
                    Deny
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
