from abc import ABC, abstractmethod
from typing import List
import httpx

from app.config import settings
from app.models import PolicyCitation


class LLMProvider(ABC):
    """Pluggable LLM synthesis interface with safe local RAG fallback."""

    name: str = "local"

    @abstractmethod
    def answer_question(
        self,
        policy_number: str,
        question: str,
        citations: List[PolicyCitation],
    ) -> str:
        raise NotImplementedError


class LocalHeuristicProvider(LLMProvider):
    """Zero-cost deterministic extractive QA provider grounded in retrieved clauses."""

    name = "local-rag-heuristic"

    def answer_question(
        self,
        policy_number: str,
        question: str,
        citations: List[PolicyCitation],
    ) -> str:
        if not citations:
            return (
                f"No matching clauses were found in policy {policy_number} for "
                f"\"{question}\". Consider uploading the full policy PDF or "
                f"checking endorsement riders with an adjuster."
            )

        lead = citations[0]
        bullets = [f"- **{c.clause}**: {c.excerpt}" for c in citations[:3]]
        return (
            f"Based on policy {policy_number}, the most relevant guidance appears "
            f"under **{lead.clause}** (relevance {lead.relevanceScore:.2f}).\n\n"
            + "\n".join(bullets)
            + "\n\nPlease verify any optional endorsements or sub-limits before "
              "finalizing a coverage determination."
        )


class OpenAIProvider(LLMProvider):
    """OpenAI Chat Completions provider (requires OPENAI_API_KEY)."""

    name = "openai"

    def answer_question(
        self,
        policy_number: str,
        question: str,
        citations: List[PolicyCitation],
    ) -> str:
        if not settings.openai_api_key:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)

        context = "\n\n".join(
            f"[{c.clause} | score={c.relevanceScore:.2f}]\n{c.excerpt}" for c in citations
        )
        prompt = (
            f"You are an insurance policy QA assistant for policy {policy_number}. "
            f"Answer strictly from the provided policy excerpts and cite clause names.\n\n"
            f"Excerpts:\n{context}\n\nQuestion: {question}"
        )
        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                    json={
                        "model": settings.openai_model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.1,
                    },
                )
                resp.raise_for_status()
                return resp.json()["choices"][0]["message"]["content"].strip()
        except Exception:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)


class GeminiProvider(LLMProvider):
    """Google Gemini REST API provider (requires GEMINI_API_KEY)."""

    name = "gemini"

    def answer_question(
        self,
        policy_number: str,
        question: str,
        citations: List[PolicyCitation],
    ) -> str:
        if not settings.gemini_api_key:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)

        context = "\n\n".join(
            f"[{c.clause} | score={c.relevanceScore:.2f}]\n{c.excerpt}" for c in citations
        )
        prompt = (
            f"You are an insurance policy QA assistant for policy {policy_number}. "
            f"Answer strictly using these policy excerpts and cite clauses:\n\n"
            f"{context}\n\nQuestion: {question}"
        )
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
        )
        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    url,
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)


class OciGenAIProvider(LLMProvider):
    """Oracle Cloud Infrastructure (OCI) GenAI adapter."""

    name = "oci-genai"

    def answer_question(
        self,
        policy_number: str,
        question: str,
        citations: List[PolicyCitation],
    ) -> str:
        if not settings.oci_endpoint or not settings.oci_api_key:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)

        context = "\n\n".join(f"[{c.clause}]\n{c.excerpt}" for c in citations)
        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    settings.oci_endpoint,
                    headers={"Authorization": f"Bearer {settings.oci_api_key}"},
                    json={
                        "model": settings.oci_model,
                        "prompt": (
                            f"Policy {policy_number} excerpts:\n{context}\n\n"
                            f"Question: {question}\nAnswer concisely with clause citations:"
                        ),
                    },
                )
                resp.raise_for_status()
                return resp.json().get("text") or resp.json().get("answer") or ""
        except Exception:
            return LocalHeuristicProvider().answer_question(policy_number, question, citations)


def get_llm_provider() -> LLMProvider:
    choice = settings.llm_provider.lower()
    if choice == "openai":
        return OpenAIProvider()
    if choice == "gemini":
        return GeminiProvider()
    if choice in {"oci", "oci_genai", "oci-genai"}:
        return OciGenAIProvider()
    return LocalHeuristicProvider()
