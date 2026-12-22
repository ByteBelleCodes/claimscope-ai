from pathlib import Path
from app.main import app, policy_store
from app.models import PolicyQaRequest, TriageRequest
from fastapi.testclient import TestClient

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "UP"
    assert "provider" in data


def test_ingest_qa_and_triage_flow():
    policy_text = (
        "SECTION 3 - EXCLUSIONS\n"
        "Clause 3.1 Flood & Surface Water Exclusion: Rising floodwaters are excluded.\n"
        "Clause 4.2 Comprehensive Coverage: Windshield chip repairs waived to $0 deductible."
    )
    resp = client.post(
        "/api/policies/ingest",
        data={"policyNumber": "POL-API-TEST"},
        files={"file": ("policy.txt", policy_text.encode("utf-8"), "text/plain")},
    )
    assert resp.status_code == 200
    ingest_data = resp.json()
    assert ingest_data["chunkCount"] >= 1

    qa_resp = client.post(
        "/api/qa/ask",
        json=PolicyQaRequest(
            policyNumber="POL-API-TEST",
            question="Are rising floodwaters covered?",
        ).model_dump(),
    )
    assert qa_resp.status_code == 200
    qa_data = qa_resp.json()
    assert len(qa_data["citations"]) >= 1
    assert "flood" in qa_data["answer"].lower()

    triage_resp = client.post(
        "/api/triage/evaluate",
        json=TriageRequest(
            policyNumber="POL-API-TEST",
            claimType="HOMEOWNERS",
            incidentDate="2026-12-10",
            estimatedAmount=15000.0,
            description="Rising floodwaters damaged garage floor.",
        ).model_dump(),
    )
    assert triage_resp.status_code == 200
    assert triage_resp.json()["coverageStatus"] == "EXCLUDED"
