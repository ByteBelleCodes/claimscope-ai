from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field


class PolicyChunk(BaseModel):
    chunkId: str
    policyNumber: str
    section: str
    text: str
    page: int = 1


class PolicyIngestResponse(BaseModel):
    policyNumber: str
    filename: str
    chunkCount: int
    pageCount: int
    extractedText: str
    preview: str


class PolicyCitation(BaseModel):
    clause: str
    excerpt: str
    relevanceScore: float = Field(..., ge=0.0, le=1.0)


class PolicyQaRequest(BaseModel):
    policyNumber: str
    question: str = Field(..., min_length=3)
    policyText: Optional[str] = None
    topK: int = Field(default=4, ge=1, le=10)


class PolicyQaResponse(BaseModel):
    policyNumber: str
    question: str
    answer: str
    citations: List[PolicyCitation]
    provider: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class TriageRequest(BaseModel):
    idempotencyKey: Optional[str] = None
    claimId: Optional[int] = None
    claimNumber: Optional[str] = None
    policyId: Optional[int] = None
    policyNumber: str
    claimType: str = "HOMEOWNERS"
    incidentDate: str
    estimatedAmount: float = Field(..., ge=0.0)
    description: str = Field(..., min_length=5)
    policyText: Optional[str] = None
    attempt: int = 1


class TriageResult(BaseModel):
    idempotencyKey: Optional[str] = None
    claimId: Optional[int] = None
    claimNumber: Optional[str] = None
    severityScore: int = Field(..., ge=0, le=100)
    severityLevel: str
    fraudRiskScore: int = Field(..., ge=0, le=100)
    fraudRiskLevel: str
    recommendedAction: str
    coverageStatus: str
    coverageGaps: List[str]
    redFlags: List[str]
    policyCitations: List[PolicyCitation]
    summary: str
    provider: str
    processedAt: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class HealthResponse(BaseModel):
    status: str
    service: str
    provider: str
    indexedPolicies: int
    workerEnabled: bool
