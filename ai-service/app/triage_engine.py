from datetime import date, datetime
from typing import List, Tuple

from app.llm_providers import get_llm_provider
from app.models import PolicyCitation, TriageRequest, TriageResult
from app.policy_store import PolicyStore
from app.rag_engine import HybridRetriever


EXCLUSION_RULES: List[Tuple[str, List[str], str]] = [
    (
        "Flood / Surface Water Exclusion (Clause 3.1)",
        ["flood", "storm surge", "rising water", "tidal", "river overflow", "surface water"],
        "Rising floodwaters and storm surge are excluded under HO-3 policies; separate NFIP/private flood coverage is required.",
    ),
    (
        "Earth Movement Exclusion (Clause 3.2)",
        ["earthquake", "sinkhole", "landslide", "mudflow", "foundation settle"],
        "Earth movement and sinkhole losses are excluded unless an optional endorsement is attached.",
    ),
    (
        "Gradual Seepage / Mold Limitation (Clause 3.3)",
        ["slow leak", "continuous seepage", "months", "gradual", "rot", "mold"],
        "Repeated leakage over 14+ days is excluded; mold remediation is capped at $10,000 if tied to a covered sudden event.",
    ),
    (
        "Wear, Tear & Maintenance Exclusion (Clause 3.4)",
        ["wear and tear", "corroded", "deferred maintenance", "termite", "pest", "faulty workmanship"],
        "Ordinary deterioration, corrosion, and maintenance failures are excluded from coverage.",
    ),
    (
        "Sewer & Drain Backup Exclusion (Clause 3.6)",
        ["sewer backup", "drain backup", "sump pump"],
        "Water backup from sewers or drains is excluded without a Water Backup Endorsement.",
    ),
    (
        "Commercial / Rideshare Exclusion (Clause 3.5 & 4.4)",
        ["airbnb", "short-term rental", "uber", "lyft", "doordash", "delivery driving", "rideshare"],
        "Commercial rental or active rideshare/delivery usage is excluded without a specialized endorsement.",
    ),
]

FRAUD_INDICATORS: List[Tuple[str, int, str]] = [
    ("no police report", 22, "Missing police report for theft or hit-and-run event."),
    ("no signs of forced entry", 20, "Unforced entry reported for high-value theft claim."),
    ("no receipts", 18, "No receipts or proof of ownership available for claimed items."),
    ("cash payout", 20, "Explicit request for urgent or expedited cash payout."),
    ("expedited", 12, "Urgency pressure to settle before standard verification."),
    ("leaving the country", 18, "Claimant indicates imminent international departure."),
    ("duplicate", 25, "Potential duplicate claim indicator mentioned."),
    ("prior damage", 15, "Reference to pre-existing or prior damage."),
    ("unlocked", 10, "Property reportedly left unsecured/unlocked."),
    ("several months", 14, "Vague incident timeline spanning multiple months."),
]


def _severity_label(score: int) -> str:
    if score >= 80:
        return "CRITICAL"
    if score >= 55:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "LOW"


def _fraud_label(score: int) -> str:
    if score >= 65:
        return "HIGH"
    if score >= 35:
        return "MEDIUM"
    return "LOW"


def _days_since_incident(incident_date_str: str) -> int:
    try:
        inc = datetime.strptime(incident_date_str[:10], "%Y-%m-%d").date()
        return max((date.today() - inc).days, 0)
    except Exception:
        return 0


class TriageEngine:
    """Evaluates claim descriptions against indexed policy text using hybrid RAG + rules."""

    def __init__(self, policy_store: PolicyStore) -> None:
        self.policy_store = policy_store
        self.retriever = HybridRetriever()

    def evaluate(self, request: TriageRequest) -> TriageResult:
        chunks = self.policy_store.get_chunks(request.policyNumber, request.policyText)
        hits = self.retriever.search(
            query=f"{request.claimType} {request.description}",
            chunks=chunks,
            top_k=4,
        )
        citations: List[PolicyCitation] = self.retriever.to_citations(hits)

        desc_lower = request.description.lower()
        amount = request.estimatedAmount

        # 1. Severity Score (0-100)
        severity = 12
        if amount >= 50000:
            severity += 55
        elif amount >= 25000:
            severity += 42
        elif amount >= 10000:
            severity += 30
        elif amount >= 3000:
            severity += 18
        elif amount >= 500:
            severity += 8

        high_severity_terms = ["fire", "flood", "storm surge", "rupture", "injury", "total loss", "structural"]
        for term in high_severity_terms:
            if term in desc_lower:
                severity += 10
        severity = min(severity, 100)

        # 2. Coverage Gaps
        coverage_gaps: List[str] = []
        for label, keywords, explanation in EXCLUSION_RULES:
            if any(kw in desc_lower for kw in keywords):
                coverage_gaps.append(f"{label}: {explanation}")

        if request.claimType.upper() == "THEFT" and any(k in desc_lower for k in ["jewelry", "watch", "watches"]):
            if amount > 2500:
                coverage_gaps.append(
                    "Jewelry Sub-Limit (Clause 2.4): Unscheduled jewelry/watches are capped at $2,500."
                )

        if amount > 10000 and "receipt" not in desc_lower and "invoice" not in desc_lower and "estimate" not in desc_lower:
            coverage_gaps.append(
                "Documentation Threshold (Clause 5.3): Claims over $10,000 require itemized estimates and Sworn Proof of Loss."
            )

        # 3. Fraud Risk Score (0-100)
        fraud = 8
        red_flags: List[str] = []
        for phrase, weight, reason in FRAUD_INDICATORS:
            if phrase in desc_lower:
                fraud += weight
                red_flags.append(reason)

        days_lag = _days_since_incident(request.incidentDate)
        if days_lag > 90:
            fraud += 20
            red_flags.append(
                f"Late reporting detected ({days_lag} days post-incident; exceeds 90-day Clause 5.1 threshold)."
            )
        elif days_lag > 30 and request.claimType.upper() == "THEFT":
            fraud += 14
            red_flags.append(f"Delayed theft reporting ({days_lag} days; policy requires 24-hour notice).")

        if amount >= 25000 and not red_flags and "photo" not in desc_lower and "police report" not in desc_lower:
            fraud += 12
            red_flags.append("High dollar claim lacks mention of supporting photos or official report.")

        fraud = min(fraud, 100)

        # 4. Coverage Status & Recommended Action
        if coverage_gaps and any("Flood" in g or "Earth Movement" in g or "Commercial" in g for g in coverage_gaps):
            coverage_status = "EXCLUDED"
        elif coverage_gaps:
            coverage_status = "PARTIAL_COVERAGE"
        else:
            coverage_status = "LIKELY_COVERED"

        if fraud >= 65:
            recommended_action = "SIU_ESCALATION"
        elif coverage_status == "EXCLUDED":
            recommended_action = "COVERAGE_REVIEW"
        elif severity <= 25 and fraud < 25 and amount <= 1000:
            recommended_action = "AUTO_APPROVE"
        else:
            recommended_action = "ADJUSTER_REVIEW"

        severity_level = _severity_label(severity)
        fraud_level = _fraud_label(fraud)
        provider = get_llm_provider()

        summary = (
            f"Evaluated {request.claimType} claim (${amount:,.2f}) against policy {request.policyNumber}. "
            f"Severity is {severity_level} ({severity}/100) and fraud risk is {fraud_level} ({fraud}/100). "
            f"Coverage assessment: {coverage_status.replace('_', ' ').title()}. "
            f"Recommended workflow: {recommended_action.replace('_', ' ').title()}."
        )
        if coverage_gaps:
            summary += f" Flagged {len(coverage_gaps)} potential coverage gap(s)."
        if red_flags:
            summary += f" Identified {len(red_flags)} risk indicator(s) warranting review."

        return TriageResult(
            idempotencyKey=request.idempotencyKey,
            claimId=request.claimId,
            claimNumber=request.claimNumber,
            severityScore=severity,
            severityLevel=severity_level,
            fraudRiskScore=fraud,
            fraudRiskLevel=fraud_level,
            recommendedAction=recommended_action,
            coverageStatus=coverage_status,
            coverageGaps=coverage_gaps,
            redFlags=red_flags,
            policyCitations=citations,
            summary=summary,
            provider=provider.name,
        )
