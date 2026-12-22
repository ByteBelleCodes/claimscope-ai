# ClaimScope AI — Insurance Claims Triage & Policy QA Platform

An end-to-end, microservices-based **Property & Casualty (P&C) Insurance Claims Triage and Policy QA Platform** built with **Java 21 / Spring Boot 3**, **Python 3.11 / FastAPI**, **Hybrid RAG**, **RabbitMQ**, **PostgreSQL**, **React / TypeScript**, and **Docker**.

ClaimScope AI lets policyholders upload insurance policies, ask natural-language coverage questions backed by clause citations, and submit claims that are asynchronously evaluated for **severity**, **fraud risk**, **coverage gaps**, and **recommended adjuster actions**.

## Architecture

```mermaid
flowchart LR
    UI["React + TypeScript<br/>(Nginx :80)"] -->|"/api/* + JWT"| SB["Spring Boot 3<br/>Core Service (:8080)"]
    SB -->|"JPA + Flyway"| PG[("PostgreSQL 16<br/>(:5432)")]
    SB -->|"Policy PDF & QA Proxy"| AI["FastAPI AI & RAG<br/>Service (:8000)"]
    SB -->|"TriageJobMessage<br/>(claims.triage.request)"| RMQ[["RabbitMQ 3.13<br/>Exchange + DLQ"]]
    RMQ -->|"Consume + Retry"| WRK["Python Triage Worker<br/>(Idempotency Cache)"]
    WRK -->|"TriageResultMessage<br/>(claims.triage.result)"| RMQ
    RMQ -->|"Apply Result"| SB
    AI -->|"Pluggable Provider"| LLM["Local BM25/TF-IDF RAG<br/>or OpenAI / Gemini / OCI GenAI"]
```

## Key Engineering Highlights

- **Asynchronous Microservices Orchestration:** Spring Boot dispatches claim triage jobs to RabbitMQ (`claims.exchange` → `claims.triage.request.queue`) with dead-letter exchange (`claims.dlx` → `claims.triage.dlq`) and automatic retry handling, plus a resilient synchronous REST fallback if the broker is unavailable.
- **End-to-End Idempotency:** Claims accept an `Idempotency-Key` header (unique DB constraint in PostgreSQL), while the Python worker maintains a bounded LRU idempotency cache so redelivered messages never produce duplicate triage reports.
- **Zero-Key Hybrid RAG & Pluggable LLM Interface:** Combines **BM25 + TF-IDF cosine similarity** over clause-aware PDF chunks (`pypdf`) so policy QA and triage scoring work **100% locally with zero paid API keys**. Switch seamlessly via `LLM_PROVIDER=openai|gemini|oci_genai`.
- **Stateless JWT RBAC:** Spring Security 6 + JJWT 0.12.x with `USER` (policyholder) and `ADJUSTER` roles. Policyholders only view their own claims; adjusters manage the full triage queue and status transitions (`APPROVED`, `ESCALATED_SIU`, `DENIED`).
- **Database Versioning & Seed Data:** Flyway migrations (`V1__init_schema.sql`, `V2__seed_data.sql`) ship with a realistic combined HO-3 Homeowners & Auto policy and 3 pre-triaged demo claims.
- **Automated CI Pipeline:** `.github/workflows/ci.yml` executes `pytest`, `mvn -B verify`, and `npm run build` on every push and pull request.

## Quick Start (One Command)

```bash
cp .env.example .env
docker compose up --build
```

Once healthy:
- **Frontend Dashboard:** http://localhost
- **Spring Boot API:** http://localhost:8080/actuator/health
- **FastAPI AI Docs (Swagger):** http://localhost:8000/docs
- **RabbitMQ Management UI:** http://localhost:15672 (`guest` / `guest`)

### Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Adjuster** | `adjuster@claimscope.ai` | `DemoPass123!` |
| **Policyholder** | `user@claimscope.ai` | `DemoPass123!` |

Try uploading `sample-data/apex_pc_home_auto_policy.pdf` on the **Policies & QA** tab or loading the preset scenarios from `sample-data/sample_claims.json` on the **Submit Claim** tab.

## REST API Reference (Spring Boot Core `:8080`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `USER` or `ADJUSTER` and receive a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user summary |
| `GET` | `/api/policies` | Authenticated | List uploaded policies |
| `POST` | `/api/policies/upload` | Authenticated | Upload policy PDF/TXT (`multipart/form-data`) and index in RAG |
| `POST` | `/api/qa/ask` | Authenticated | Ask a policy question (proxied to FastAPI hybrid RAG) |
| `POST` | `/api/claims` | Authenticated | Submit claim (supports `Idempotency-Key` header) & dispatch triage |
| `GET` | `/api/claims` | Authenticated | List claims (all for `ADJUSTER`, own claims for `USER`) |
| `GET` | `/api/claims/{id}` | Authenticated | Retrieve single claim with triage report & citations |
| `PATCH` | `/api/claims/{id}/status` | `ADJUSTER` only | Update claim status and adjuster decision notes |
| `GET` | `/api/dashboard/metrics` | Authenticated | Aggregate counts, exposure, and avg severity/fraud scores |

## FastAPI AI Service Endpoints (`:8000`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service status, active LLM provider, indexed policy count |
| `POST` | `/api/policies/ingest` | Extract PDF/TXT text with `pypdf` and create clause-aware chunks |
| `POST` | `/api/qa/ask` | Hybrid BM25 + TF-IDF retrieval + pluggable LLM answer synthesis |
| `POST` | `/api/triage/evaluate` | Synchronous claim triage scoring (severity, fraud risk, gaps, citations) |

## Repository Structure

```text
claimscope-ai/
├── backend-spring/        # Java 21, Spring Boot 3, JPA, Flyway, Security JWT, RabbitMQ
├── ai-service/            # Python 3.11, FastAPI, pypdf, BM25/TF-IDF RAG, RabbitMQ worker
├── frontend/              # React 18, TypeScript, Vite, Nginx multi-stage Docker build
├── sample-data/           # Realistic P&C policy PDF/TXT + sample claim payloads JSON
├── .github/workflows/     # CI pipeline (pytest, Maven verify, Vite build)
├── docker-compose.yml     # Full 5-service orchestration
└── .env.example           # Environment configuration template
```

## Running Tests Locally

```bash
# Python AI & RAG Service
cd ai-service && pip install -r requirements.txt && pytest -v

# Spring Boot Core Backend
cd backend-spring && mvn -B verify

# Frontend Type-Check & Build
cd frontend && npm install && npm run build
```

## Push to GitHub (`github.com/ByteBelleCodes`)

```bash
# 1. Initialize repository
cd claimscope-ai
git init -b main
git add .
git commit -m "feat: initial end-to-end ClaimScope AI claims triage & policy QA platform"

# 2. Create repo on GitHub named 'claimscope-ai' under ByteBelleCodes, then push
git remote add origin https://github.com/ByteBelleCodes/claimscope-ai.git
git push -u origin main
```

---

*Built as a full-stack portfolio showcase demonstrating distributed Java/Spring Boot microservices, asynchronous messaging, PostgreSQL schema evolution, Python/FastAPI AI workflows, and responsive React/TypeScript engineering.*
