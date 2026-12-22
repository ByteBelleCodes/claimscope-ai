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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.1rem" }}>
        <div>
          <h2>{user?.role === "ADJUSTER" ? "Adjuster Triage Queue" : "My Submitted Claims"}</h2>
          <p className="muted">Live severity scoring, fraud-risk detection, and policy citation analysis.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadData}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {metrics && (
        <div className="grid-metrics">
          <div className="metric-card">
            <div className="metric-label">Total Claims</div>
            <div className="metric-value">{metrics.totalClaims}</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">In Review</div>
            <div className="metric-value" style={{ color: "#d97706" }}>
              {metrics.inReview}
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">SIU Escalations</div>
            <div className="metric-value" style={{ color: "#dc2626" }}>
              {metrics.escalatedSiu}
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Avg Severity / Fraud</div>
            <div className="metric-value" style={{ fontSize: "1.45rem" }}>
              {metrics.averageSeverityScore} / {metrics.averageFraudRiskScore}
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Total Exposure</div>
            <div className="metric-value" style={{ fontSize: "1.45rem" }}>
              ${Number(metrics.totalEstimatedExposure).toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card muted">Loading claims...</div>
      ) : claims.length === 0 ? (
        <div className="card muted">No claims yet. Submit a claim to trigger AI triage!</div>
      ) : (
        <div className="claim-list">
          {claims.map((claim) => (
            <div key={claim.id} className="card">
              <div className="claim-header">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                    <strong>{claim.claimNumber}</strong>
                    <StatusBadge status={claim.status} />
                    <span className="badge badge-denied">{claim.claimType}</span>
                  </div>
                  <p className="muted" style={{ marginTop: "0.25rem" }}>
                    Policy: <strong>{claim.policyNumber}</strong> &bull; Incident: {claim.incidentDate} &bull; Est. $
                    {Number(claim.estimatedAmount).toLocaleString()} &bull; Submitted by {claim.submittedByName}
                  </p>
                </div>

                {claim.triageReport && (
                  <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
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

              <p style={{ marginTop: "0.75rem", fontSize: "0.93rem" }}>{claim.description}</p>

              {claim.triageReport ? (
                <div className="triage-box">
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                    <strong>AI Triage Summary</strong>
                    <span className="muted" style={{ fontSize: "0.78rem" }}>
                      Action: <strong>{claim.triageReport.recommendedAction.replace(/_/g, " ")}</strong> &bull; Coverage:{" "}
                      <strong>{claim.triageReport.coverageStatus.replace(/_/g, " ")}</strong> &bull; Provider:{" "}
                      {claim.triageReport.provider}
                    </span>
                  </div>
                  <p style={{ marginTop: "0.4rem", fontSize: "0.88rem" }}>{claim.triageReport.summary}</p>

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
                <div style={{ marginTop: "0.95rem", display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    style={{ flex: 1, minWidth: "220px" }}
                    placeholder="Add adjuster decision note..."
                    value={noteDrafts[claim.id] ?? claim.adjusterNotes ?? ""}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [claim.id]: e.target.value }))}
                  />
                  <button className="btn btn-secondary" onClick={() => handleStatusChange(claim.id, "APPROVED")}>
                    Approve
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleStatusChange(claim.id, "ESCALATED_SIU")}>
                    Escalate SIU
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleStatusChange(claim.id, "DENIED")}>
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
