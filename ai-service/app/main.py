import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.llm_providers import get_llm_provider
from app.models import (
    HealthResponse,
    PolicyIngestResponse,
    PolicyQaRequest,
    PolicyQaResponse,
    TriageRequest,
    TriageResult,
)
from app.pdf_ingestor import extract_text_from_pdf
from app.policy_store import PolicyStore
from app.rag_engine import HybridRetriever
from app.triage_engine import TriageEngine
from app.worker import TriageRabbitWorker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("claimscope.ai")

policy_store = PolicyStore()
retriever = HybridRetriever()
triage_engine = TriageEngine(policy_store)
_worker: Optional[TriageRabbitWorker] = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _worker
    if settings.enable_worker:
        _worker = TriageRabbitWorker(policy_store, triage_engine)
        _worker.start()
        logger.info("Background RabbitMQ triage worker started.")
    yield
    if _worker:
        _worker.stop()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Policy PDF ingestion, local hybrid RAG QA, and automated claims triage microservice.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="UP",
        service=settings.app_name,
        provider=get_llm_provider().name,
        indexedPolicies=policy_store.count(),
        workerEnabled=settings.enable_worker,
    )


@app.get("/api/policies")
def list_indexed_policies() -> dict:
    return {"policies": policy_store.list_policies()}


@app.post("/api/policies/ingest", response_model=PolicyIngestResponse)
async def ingest_policy(
    policyNumber: str = Form(...),
    file: UploadFile = File(...),
) -> PolicyIngestResponse:
    filename = file.filename or "policy.pdf"
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        if filename.lower().endswith(".pdf"):
            extracted_text, page_count = extract_text_from_pdf(content)
        else:
            extracted_text = content.decode("utf-8", errors="ignore")
            page_count = 1
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse policy document: {exc}") from exc

    if not extracted_text.strip():
        raise HTTPException(status_code=400, detail="No readable text could be extracted from file.")

    chunks = policy_store.index_text(policyNumber.strip(), extracted_text)
    preview = extracted_text[:400].replace("\n", " ").strip()

    return PolicyIngestResponse(
        policyNumber=policyNumber.strip(),
        filename=filename,
        chunkCount=len(chunks),
        pageCount=page_count,
        extractedText=extracted_text,
        preview=preview,
    )


@app.post("/api/qa/ask", response_model=PolicyQaResponse)
def ask_policy_question(request: PolicyQaRequest) -> PolicyQaResponse:
    chunks = policy_store.get_chunks(request.policyNumber, request.policyText)
    if not chunks:
        raise HTTPException(
            status_code=404,
            detail=f"Policy '{request.policyNumber}' is not indexed yet. Upload the PDF or provide policyText.",
        )

    hits = retriever.search(request.question, chunks, top_k=request.topK)
    citations = retriever.to_citations(hits)
    provider = get_llm_provider()
    answer = provider.answer_question(request.policyNumber, request.question, citations)
    confidence = round(citations[0].relevanceScore, 2) if citations else 0.0

    return PolicyQaResponse(
        policyNumber=request.policyNumber,
        question=request.question,
        answer=answer,
        citations=citations,
        provider=provider.name,
        confidence=confidence,
    )


@app.post("/api/triage/evaluate", response_model=TriageResult)
def evaluate_claim(request: TriageRequest) -> TriageResult:
    return triage_engine.evaluate(request)
