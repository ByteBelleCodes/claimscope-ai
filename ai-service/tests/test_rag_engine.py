from app.pdf_ingestor import chunk_policy_text
from app.rag_engine import HybridRetriever


SAMPLE_POLICY = """
SECTION 2 - HOMEOWNERS COVERED PERILS (HO-3)
- Clause 2.3 Sudden & Accidental Water Discharge: Covers sudden bursting or rupture of interior plumbing or appliances.

SECTION 3 - HOMEOWNERS EXCLUSIONS & COVERAGE GAPS
- Clause 3.1 Flood & Surface Water Exclusion: Rising floodwaters, storm surge, and tidal waves are NOT covered.
- Clause 3.2 Earth Movement Exclusion: Earthquake and sinkhole collapse are excluded.
"""


def test_chunk_policy_text_preserves_sections():
    chunks = chunk_policy_text("POL-TEST-1", SAMPLE_POLICY, chunk_size=300, chunk_overlap=40)
    assert len(chunks) >= 2
    assert all(c.policyNumber == "POL-TEST-1" for c in chunks)
    assert any("Flood" in c.text for c in chunks)


def test_hybrid_retriever_ranks_flood_exclusion_first():
    chunks = chunk_policy_text("POL-TEST-1", SAMPLE_POLICY, chunk_size=300, chunk_overlap=40)
    retriever = HybridRetriever()
    hits = retriever.search("Is storm surge floodwater covered?", chunks, top_k=2)
    assert len(hits) >= 1
    top_chunk, top_score = hits[0]
    assert "flood" in top_chunk.text.lower()
    assert 0.0 < top_score <= 1.0
