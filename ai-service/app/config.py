import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "ClaimScope AI Service")
    environment: str = os.getenv("ENVIRONMENT", "development")
    policy_storage_dir: str = os.getenv("POLICY_STORAGE_DIR", "./data/policies")

    # LLM Provider: local | openai | gemini | oci_genai
    llm_provider: str = os.getenv("LLM_PROVIDER", "local").lower()
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    oci_endpoint: str = os.getenv("OCI_GENAI_ENDPOINT", "")
    oci_api_key: str = os.getenv("OCI_GENAI_API_KEY", "")
    oci_model: str = os.getenv("OCI_GENAI_MODEL", "cohere.command-r-plus")

    # RabbitMQ Topology (matches Spring Boot RabbitMQConfig)
    enable_worker: bool = os.getenv("ENABLE_RABBIT_WORKER", "false").lower() == "true"
    rabbitmq_host: str = os.getenv("RABBITMQ_HOST", "localhost")
    rabbitmq_port: int = int(os.getenv("RABBITMQ_PORT", "5672"))
    rabbitmq_user: str = os.getenv("RABBITMQ_USER", "guest")
    rabbitmq_pass: str = os.getenv("RABBITMQ_PASS", "guest")
    rabbitmq_vhost: str = os.getenv("RABBITMQ_VHOST", "/")

    claims_exchange: str = os.getenv("CLAIMS_EXCHANGE", "claims.exchange")
    claims_dlx: str = os.getenv("CLAIMS_DLX", "claims.dlx")
    triage_request_queue: str = os.getenv(
        "TRIAGE_REQUEST_QUEUE", "claims.triage.request.queue"
    )
    triage_request_routing_key: str = os.getenv(
        "TRIAGE_REQUEST_ROUTING_KEY", "claims.triage.request"
    )
    triage_result_queue: str = os.getenv(
        "TRIAGE_RESULT_QUEUE", "claims.triage.result.queue"
    )
    triage_result_routing_key: str = os.getenv(
        "TRIAGE_RESULT_ROUTING_KEY", "claims.triage.result"
    )
    triage_dlq: str = os.getenv("TRIAGE_DLQ", "claims.triage.dlq")
    max_retries: int = int(os.getenv("TRIAGE_MAX_RETRIES", "3"))

    # RAG Chunking
    chunk_size: int = int(os.getenv("RAG_CHUNK_SIZE", "650"))
    chunk_overlap: int = int(os.getenv("RAG_CHUNK_OVERLAP", "120"))


settings = Settings()
