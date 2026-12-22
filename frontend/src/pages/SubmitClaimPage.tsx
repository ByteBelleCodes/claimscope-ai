import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import type { ClaimType, Policy } from "../types";

interface SubmitClaimPageProps {
  onSubmitted: () => void;
}

const DEMO_PRESETS = [
  {
    label: "Kitchen Pipe Burst",
    claimType: "HOMEOWNERS" as ClaimType,
    incidentDate: "2026-12-10",
    estimatedAmount: 18500,
    description:
      "Supply line under the kitchen sink suddenly ruptured while out for groceries, flooding the hardwood floor. Water main was shut off immediately and emergency drying fans were placed ($1,200). Photos and plumber invoice attached.",
  },
  {
    label: "Storm Surge Flood (Excluded)",
    claimType: "HOMEOWNERS" as ClaimType,
    incidentDate: "2026-10-14",
    estimatedAmount: 42000,
    description:
      "Rising floodwater and storm surge from the nearby creek entered the ground floor garage and living room after heavy coastal rain, damaging drywall and furniture.",
  },
  {
    label: "Windshield Chip (Auto-Approve)",
    claimType: "AUTO" as ClaimType,
    incidentDate: "2026-12-18",
    estimatedAmount: 165,
    description:
      "Small gravel stone kicked up on I-95 left a quarter-sized chip on the passenger side windshield. Safelite confirmed it can be repaired without full glass replacement.",
  },
];

export const SubmitClaimPage: React.FC<SubmitClaimPageProps> = ({ onSubmitted }) => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [policyNumber, setPolicyNumber] = useState("POL-HO-2026-1001");
  const [claimType, setClaimType] = useState<ClaimType>("HOMEOWNERS");
  const [incidentDate, setIncidentDate] = useState("2026-12-15");
  const [estimatedAmount, setEstimatedAmount] = useState("5000");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    api
      .listPolicies()
      .then((list) => {
        setPolicies(list);
        if (list.length > 0) setPolicyNumber(list[0].policyNumber);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const idempotencyKey = `ui-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const claim = await api.submitClaim({
        policyNumber,
        claimType,
        incidentDate,
        estimatedAmount: Number(estimatedAmount),
        description,
        idempotencyKey,
      });
      setSuccess(`Submitted ${claim.claimNumber} (${claim.status}). Redirecting to dashboard...`);
      setTimeout(() => onSubmitted(), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit claim.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">New claim</div>
          <h1>Submit a claim</h1>
          <p className="muted">Add incident details for automated policy and risk triage.</p>
        </div>
      </div>
      <div className="card">
      <div className="panel-heading">
        <h3>Claim details</h3>
        <p className="muted">Start from a scenario or enter a new loss report.</p>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "18px" }}>
        {DEMO_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: "11.5px" }}
            onClick={() => {
              setClaimType(preset.claimType);
              setIncidentDate(preset.incidentDate);
              setEstimatedAmount(String(preset.estimatedAmount));
              setDescription(preset.description);
            }}
          >
            Load: {preset.label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-row">
          <div>
            <label>Policy Number</label>
            {policies.length > 0 ? (
              <select value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)}>
                {policies.map((p) => (
                  <option key={p.id} value={p.policyNumber}>
                    {p.policyNumber} — {p.policyholderName}
                  </option>
                ))}
              </select>
            ) : (
              <input value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} required />
            )}
          </div>

          <div>
            <label>Claim Type</label>
            <select value={claimType} onChange={(e) => setClaimType(e.target.value as ClaimType)}>
              <option value="HOMEOWNERS">HOMEOWNERS</option>
              <option value="AUTO">AUTO</option>
              <option value="THEFT">THEFT</option>
              <option value="LIABILITY">LIABILITY</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>

          <div>
            <label>Incident Date</label>
            <input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} required />
          </div>

          <div>
            <label>Estimated Amount (USD)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={estimatedAmount}
              onChange={(e) => setEstimatedAmount(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label>Incident Description</label>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, damage observed, mitigation steps taken, and any police reports or receipts..."
            minLength={10}
            required
          />
        </div>

        <div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Dispatching..." : "Submit Claim for AI Triage"}
          </button>
        </div>
      </form>
      </div>
    </div>
  );
};
