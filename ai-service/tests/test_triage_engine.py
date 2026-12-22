from pathlib import Path
from app.models import TriageRequest
from app.policy_store import PolicyStore
from app.triage_engine import TriageEngine

SAMPLE_TEXT = """
Clause 2.3 Sudden & Accidental Water Discharge: Covers sudden bursting of interior plumbing.
Clause 2.4 Theft & Vandalism: Jewelry/watches capped at $2,500 unless scheduled.
Clause 3.1 Flood & Surface Water Exclusion: Rising floodwaters and storm surge are NOT covered.
Clause 4.2 Comprehensive Coverage: Windshield chip repairs waived to $0 deductible.
"""


def _make_engine(tmp_path: Path) -> TriageEngine:
    store = PolicyStore(storage_dir=str(tmp_path))
    store.index_text("POL-HO-2026-1001", SAMPLE_TEXT)
    return TriageEngine(store)


def test_flood_claim_flagged_as_excluded(tmp_path: Path):
    engine = _make_engine(tmp_path)
    req = TriageRequest(
        policyNumber="POL-HO-2026-1001",
        claimType="HOMEOWNERS",
        incidentDate="2026-12-10",
        estimatedAmount=42000.0,
        description="Rising floodwater and storm surge entered the ground floor living room.",
    )
    res = engine.evaluate(req)
    assert res.coverageStatus == "EXCLUDED"
    assert res.recommendedAction == "COVERAGE_REVIEW"
    assert any("Flood" in gap for gap in res.coverageGaps)
    assert res.severityLevel in {"HIGH", "CRITICAL"}


def test_suspicious_theft_escalated_to_siu(tmp_path: Path):
    engine = _make_engine(tmp_path)
    req = TriageRequest(
        policyNumber="POL-HO-2026-1001",
        claimType="THEFT",
        incidentDate="2026-08-01",
        estimatedAmount=38500.0,
        description=(
            "Luxury watches stolen with no signs of forced entry, no police report filed, "
            "no receipts, requesting urgent cash payout before leaving the country."
        ),
    )
    res = engine.evaluate(req)
    assert res.fraudRiskLevel == "HIGH"
    assert res.recommendedAction == "SIU_ESCALATION"
    assert len(res.redFlags) >= 3
    assert any("Jewelry" in gap for gap in res.coverageGaps)


def test_minor_windshield_chip_auto_approved(tmp_path: Path):
    engine = _make_engine(tmp_path)
    req = TriageRequest(
        policyNumber="POL-HO-2026-1001",
        claimType="AUTO",
        incidentDate="2026-12-18",
        estimatedAmount=165.0,
        description="Small stone left a chip on passenger windshield, repair only.",
    )
    res = engine.evaluate(req)
    assert res.severityLevel == "LOW"
    assert res.fraudRiskLevel == "LOW"
    assert res.recommendedAction == "AUTO_APPROVE"
