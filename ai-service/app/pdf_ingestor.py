import io
import re
from typing import List, Tuple
from pypdf import PdfReader

from app.config import settings
from app.models import PolicyChunk


SECTION_HEADING_PATTERN = re.compile(r"^\s*SECTION\s+\d+[^\n]*$", re.IGNORECASE)
CLAUSE_PATTERN = re.compile(r"(Clause\s+\d+\.\d+[^:\n]*)", re.IGNORECASE)


def extract_text_from_pdf(file_bytes: bytes) -> Tuple[str, int]:
    """Extract normalized text and page count from raw PDF bytes using pypdf."""
    reader = PdfReader(io.BytesIO(file_bytes))
    pages: List[str] = []
    for idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append(f"[Page {idx}]\n{text}")
    return "\n\n".join(pages), len(reader.pages)


def chunk_policy_text(
    policy_number: str,
    full_text: str,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> List[PolicyChunk]:
    """Split policy text into clause-aware overlapping chunks for RAG retrieval."""
    max_len = chunk_size or settings.chunk_size
    overlap = chunk_overlap or settings.chunk_overlap
    if overlap >= max_len:
        overlap = max_len // 4

    normalized = re.sub(r"\r\n?", "\n", full_text).strip()
    if not normalized:
        return []

    raw_paragraphs = [p.strip() for p in re.split(r"\n{1,}", normalized) if p.strip()]
    chunks: List[PolicyChunk] = []
    current_section = "General Terms"
    current_page = 1
    buffer = ""
    chunk_idx = 1

    def flush(buf: str) -> None:
        nonlocal chunk_idx
        text = buf.strip()
        if not text:
            return
        chunks.append(
            PolicyChunk(
                chunkId=f"{policy_number}-C{chunk_idx:03d}",
                policyNumber=policy_number,
                section=current_section,
                text=text,
                page=current_page,
            )
        )
        chunk_idx += 1

    for para in raw_paragraphs:
        page_match = re.match(r"^\[Page\s+(\d+)\]$", para, re.IGNORECASE)
        if page_match:
            current_page = int(page_match.group(1))
            continue

        if SECTION_HEADING_PATTERN.match(para) and ":" not in para:
            if buffer:
                flush(buffer)
                buffer = ""
            current_section = para.strip()
            continue

        clause_match = CLAUSE_PATTERN.search(para)
        if clause_match:
            if buffer and len(buffer) + len(para) > max_len:
                flush(buffer)
                tail = buffer[-overlap:].strip() if overlap > 0 else ""
                buffer = tail
            current_section = clause_match.group(1).strip()

        if buffer and len(buffer) + len(para) + 1 > max_len:
            flush(buffer)
            tail = buffer[-overlap:].strip() if overlap > 0 else ""
            buffer = f"{tail}\n{para}".strip() if tail else para
        else:
            buffer = f"{buffer}\n{para}".strip() if buffer else para

    if buffer:
        flush(buffer)

    return chunks
