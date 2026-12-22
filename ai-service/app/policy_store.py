import json
from pathlib import Path
from threading import Lock
from typing import Dict, List

from app.config import settings
from app.models import PolicyChunk
from app.pdf_ingestor import chunk_policy_text


class PolicyStore:
    """Thread-safe policy chunk index persisted to local JSON files."""

    def __init__(self, storage_dir: str | None = None) -> None:
        self._dir = Path(storage_dir or settings.policy_storage_dir)
        self._lock = Lock()
        self._chunks_by_policy: Dict[str, List[PolicyChunk]] = {}
        self._dir.mkdir(parents=True, exist_ok=True)
        self._load_existing()

    def _safe_name(self, policy_number: str) -> str:
        return "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in policy_number)

    def _load_existing(self) -> None:
        for path in self._dir.glob("*.json"):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
                policy_number = data.get("policyNumber")
                raw_chunks = data.get("chunks", [])
                if policy_number and raw_chunks:
                    self._chunks_by_policy[policy_number] = [
                        PolicyChunk(**c) for c in raw_chunks
                    ]
            except Exception:
                continue

    def index_text(self, policy_number: str, text: str) -> List[PolicyChunk]:
        chunks = chunk_policy_text(policy_number, text)
        with self._lock:
            self._chunks_by_policy[policy_number] = chunks
            target = self._dir / f"{self._safe_name(policy_number)}.json"
            target.write_text(
                json.dumps(
                    {
                        "policyNumber": policy_number,
                        "chunks": [c.model_dump() for c in chunks],
                    },
                    indent=2,
                ),
                encoding="utf-8",
            )
        return chunks

    def get_chunks(self, policy_number: str, fallback_text: str | None = None) -> List[PolicyChunk]:
        with self._lock:
            existing = self._chunks_by_policy.get(policy_number)
        if existing:
            return existing
        if fallback_text and fallback_text.strip():
            return self.index_text(policy_number, fallback_text)
        return []

    def count(self) -> int:
        with self._lock:
            return len(self._chunks_by_policy)

    def list_policies(self) -> List[str]:
        with self._lock:
            return sorted(self._chunks_by_policy.keys())
