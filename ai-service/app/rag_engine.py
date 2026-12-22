import math
import re
from collections import Counter
from typing import Dict, List, Tuple

from app.models import PolicyChunk, PolicyCitation

TOKEN_PATTERN = re.compile(r"[a-z0-9]{2,}")

STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "has", "have", "had", "not", "but", "can", "will", "into", "over", "under",
    "than", "then", "also", "any", "all", "our", "you", "your", "their", "them",
    "been", "being", "may", "per", "such", "does", "did", "who", "what", "when",
    "where", "which", "how", "why", "its", "out", "off", "about", "more", "most",
}


def tokenize(text: str) -> List[str]:
    return [t for t in TOKEN_PATTERN.findall(text.lower()) if t not in STOP_WORDS]


class HybridRetriever:
    """Zero-dependency local RAG retriever combining BM25 and TF-IDF cosine similarity."""

    def __init__(self, k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b

    def search(
        self,
        query: str,
        chunks: List[PolicyChunk],
        top_k: int = 4,
    ) -> List[Tuple[PolicyChunk, float]]:
        if not query.strip() or not chunks:
            return []

        q_tokens = tokenize(query)
        if not q_tokens:
            return []

        doc_tokens = [tokenize(f"{c.section} {c.text}") for c in chunks]
        doc_freqs: Dict[str, int] = Counter()
        for toks in doc_tokens:
            for term in set(toks):
                doc_freqs[term] += 1

        n_docs = len(chunks)
        avg_dl = sum(len(t) for t in doc_tokens) / max(n_docs, 1)

        def idf_bm25(term: str) -> float:
            df = doc_freqs.get(term, 0)
            return math.log(1.0 + (n_docs - df + 0.5) / (df + 0.5))

        def idf_tfidf(term: str) -> float:
            df = doc_freqs.get(term, 0)
            return math.log((n_docs + 1.0) / (df + 1.0)) + 1.0

        q_counts = Counter(q_tokens)
        q_vec = {t: (cnt / len(q_tokens)) * idf_tfidf(t) for t, cnt in q_counts.items()}
        q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

        bm25_scores: List[float] = []
        cosine_scores: List[float] = []

        for toks in doc_tokens:
            dl = len(toks) or 1
            tf = Counter(toks)

            # BM25 score
            bm25 = 0.0
            for term in q_counts:
                if term not in tf:
                    continue
                freq = tf[term]
                denom = freq + self.k1 * (1.0 - self.b + self.b * (dl / avg_dl))
                bm25 += idf_bm25(term) * ((freq * (self.k1 + 1.0)) / denom)
            bm25_scores.append(bm25)

            # TF-IDF cosine similarity
            dot = 0.0
            d_norm_sq = 0.0
            for term, freq in tf.items():
                w = (freq / dl) * idf_tfidf(term)
                d_norm_sq += w * w
                if term in q_vec:
                    dot += w * q_vec[term]
            cosine = dot / ((math.sqrt(d_norm_sq) or 1.0) * q_norm)
            cosine_scores.append(cosine)

        max_bm25 = max(bm25_scores) if bm25_scores else 0.0
        combined: List[Tuple[PolicyChunk, float]] = []
        for idx, chunk in enumerate(chunks):
            norm_bm25 = (bm25_scores[idx] / max_bm25) if max_bm25 > 0 else 0.0
            score = round(0.6 * norm_bm25 + 0.4 * cosine_scores[idx], 4)
            if score > 0.05:
                combined.append((chunk, min(score, 1.0)))

        combined.sort(key=lambda item: item[1], reverse=True)
        return combined[:top_k]

    @staticmethod
    def to_citations(results: List[Tuple[PolicyChunk, float]]) -> List[PolicyCitation]:
        citations: List[PolicyCitation] = []
        for chunk, score in results:
            excerpt = chunk.text.replace("\n", " ").strip()
            if len(excerpt) > 260:
                excerpt = excerpt[:257].rstrip() + "..."
            citations.append(
                PolicyCitation(
                    clause=chunk.section,
                    excerpt=excerpt,
                    relevanceScore=round(float(score), 2),
                )
            )
        return citations
