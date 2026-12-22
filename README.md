<div align="center">

# ClaimScope AI

**Enterprise P&C Insurance Claims Triage & Policy QA Platform**

*Upload policies, ask citation-backed coverage questions, and triage claims asynchronously for severity, fraud risk, and coverage gaps.*

<p>
  <a href="https://github.com/ByteBelleCodes/claimscope-ai/actions/workflows/ci.yml"><img src="https://github.com/ByteBelleCodes/claimscope-ai/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Java-21-0f5c47?style=flat-square&logo=openjdk&logoColor=white" alt="Java 21" />
  <img src="https://img.shields.io/badge/Spring_Boot-3-6DB33F?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot 3" />
  <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11" />
  <img src="https://img.shields.io/badge/FastAPI-RAG-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React_18-TypeScript-3178C6?style=flat-square&logo=react&logoColor=white" alt="React + TypeScript" />
  <img src="https://img.shields.io/badge/RabbitMQ-3.13-FF6600?style=flat-square&logo=rabbitmq&logoColor=white" alt="RabbitMQ" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/License-MIT-0f5c47?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#-product-preview">Screenshots</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-key-engineering-highlights">Highlights</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-api-reference">API Reference</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

</div>

---

## Product Preview

<table>
  <tr>
    <td colspan="2" align="center">
      <img src="/workspaces/claimscope-ai/docs/screenshot/dashboard.png" width="100%" />
      <br /><sub><b>Adjuster Triage Queue</b> — Live KPI overview, severity & fraud-risk meters, and AI triage summaries</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="/workspaces/claimscope-ai/docs/screenshot/loginpage.png" alt="Split-Screen Sign In" width="100%" />
      <br /><sub><b>Role-Based Auth</b> — Stateless JWT login with one-click Adjuster & Policyholder demos</sub>
    </td>
    <td width="50%" align="center">
      <img src="/workspaces/claimscope-ai/docs/screenshot/submitclaim.png" alt="Submit a New Claim" width="100%" />
      <br /><sub><b>Claim Submission</b> — Preset scenarios, idempotent submission, and async AI dispatch</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="/workspaces/claimscope-ai/docs/screenshot/policiesqa.png" alt="Policies and RAG QA Assistant" width="100%" />
      <br /><sub><b>Policy Library & RAG Assistant</b> — PDF ingestion, chunking, and citation-backed coverage Q&amp;A</sub>
    </td>
  </tr>
</table>

---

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

---

## Key Engineering Highlights

| Capability | Implementation |
| :--- | :--- |
| **Async Microservices Orchestration** | Spring Boot dispatches claim triage jobs over RabbitMQ (`claims.exchange` → `claims.triage.request.queue`) with dead-letter routing (`claims.dlx` → `claims.triage.dlq`), retries, and a synchronous REST fallback if the broker is down. |
| **End-to-End Idempotency** | PostgreSQL enforces unique `Idempotency-Key` headers on claim submission while the Python worker keeps a bounded LRU cache so redelivered messages never duplicate triage reports. |
| **Zero-Key Hybrid RAG + Pluggable LLMs** | Combines **BM25 + TF-IDF cosine similarity** over clause-aware `pypdf` chunks so everything runs **100% locally with zero paid API keys**. Switch providers anytime via `LLM_PROVIDER=openai\|gemini\|oci_genai`. |
| **Stateless JWT RBAC** | Spring Security 6 + JJWT 0.12.x enforces `USER` (own claims only) and `ADJUSTER` (full triage queue, `APPROVED` / `ESCALATED_SIU` / `DENIED` decisions) access control. |
| **Versioned DB & Realistic Seed Data** | Flyway migrations (`V1__init_schema.sql`, `V2__seed_data.sql`) ship with a combined HO-3 Homeowners & Auto policy and 3 pre-triaged demo claims. |
| **Automated CI Pipeline** | GitHub Actions (`.github/workflows/ci.yml`) runs `pytest`, `mvn -B verify`, and `npm run build` on every push and pull request. |

---

## Quick Start

```bash
cp .env.example .env
docker compose up --build
```

| Service | Local URL | Notes |
| :--- | :--- | :--- |
| **Frontend Dashboard** | http://localhost | React 18 + TypeScript served via Nginx |
| **Spring Boot API Health** | http://localhost:8080/actuator/health | Java 21 core API & JWT auth |
| **FastAPI AI Docs** | http://localhost:8000/docs | Interactive Swagger UI for RAG & triage |
| **RabbitMQ Console** | http://localhost:15672 | Login: `guest` / `guest` |

### Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Adjuster** | `adjuster@claimscope.ai` | `DemoPass123!` |
| **Policyholder** | `user@claimscope.ai` | `DemoPass123!` |

> Tip: Upload `sample-data/apex_pc_home_auto_policy.pdf` under **Policies & QA** and test the preset claim scenarios on **Submit Claim**.

---

## API Reference

<details>
<summary><b>Spring Boot Core Service (:8080)</b></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `USER` or `ADJUSTER` and receive a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `GET` | `/api/policies` | Authenticated | List uploaded policies |
| `POST` | `/api/policies/upload` | Authenticated | Upload policy PDF/TXT (`multipart/form-data`) and index in RAG |
| `POST` | `/api/qa/ask` | Authenticated | Ask a policy question (proxied to FastAPI hybrid RAG) |
| `POST` | `/api/claims` | Authenticated | Submit claim (supports `Idempotency-Key`) & dispatch triage |
| `GET` | `/api/claims` | Authenticated | List claims (all for `ADJUSTER`, own claims for `USER`) |
| `GET` | `/api/claims/{id}` | Authenticated | Retrieve single claim with triage report & citations |
| `PATCH` | `/api/claims/{id}/status` | `ADJUSTER` | Update claim status and adjuster decision notes |
| `GET` | `/api/dashboard/metrics` | Authenticated | Aggregate claim counts, exposure, and avg risk scores |

</details>

<details>
<summary><b>FastAPI AI & RAG Service (:8000)</b></summary>

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service status, active LLM provider, and indexed policy count |
| `POST` | `/api/policies/ingest` | Extract PDF/TXT text with `pypdf` and create clause-aware chunks |
| `POST` | `/api/qa/ask` | Hybrid BM25 + TF-IDF retrieval + pluggable LLM synthesis |
| `POST` | `/api/triage/evaluate` | Synchronous claim triage scoring (severity, fraud risk, gaps, citations) |

</details>

<details>
<summary><b>Repository Structure</b></summary>

```text
claimscope-ai/
├── backend-spring/        # Java 21, Spring Boot 3, JPA, Flyway, JWT Security, RabbitMQ
├── ai-service/            # Python 3.11, FastAPI, pypdf, BM25/TF-IDF RAG, RabbitMQ worker
├── frontend/              # React 18, TypeScript, Vite, Nginx multi-stage Docker build
├── docs/screenshots/      # Product UI screenshots
├── sample-data/           # Realistic P&C policy PDF/TXT + sample claim payloads JSON
├── .github/workflows/     # CI pipeline (pytest, Maven verify, Vite build)
├── docker-compose.yml     # Full 5-service orchestration
└── .env.example           # Environment configuration template
```

</details>

---

## Running Tests Locally

```bash
# Python AI & RAG Service
cd ai-service && pip install -r requirements.txt && pytest -v

# Spring Boot Core Backend
cd backend-spring && mvn -B verify

# Frontend Type-Check & Build
cd frontend && npm install && npm run build
```

---

## Roadmap

- [ ] Persist policy chunk embeddings in `pgvector` for semantic retrieval alongside BM25.
- [ ] Add OpenTelemetry distributed tracing across Spring Boot, RabbitMQ, and FastAPI.
- [ ] Add Redis-backed rate limiting on public auth and QA endpoints.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
