CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('USER', 'ADJUSTER')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE policies (
    id BIGSERIAL PRIMARY KEY,
    policy_number VARCHAR(64) NOT NULL UNIQUE,
    policyholder_name VARCHAR(120) NOT NULL,
    line_of_business VARCHAR(40) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    extracted_text TEXT NOT NULL,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    uploaded_by_id BIGINT REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE claims (
    id BIGSERIAL PRIMARY KEY,
    claim_number VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(80) NOT NULL UNIQUE,
    policy_id BIGINT NOT NULL REFERENCES policies(id),
    submitted_by_id BIGINT NOT NULL REFERENCES users(id),
    claim_type VARCHAR(40) NOT NULL,
    incident_date DATE NOT NULL,
    estimated_amount NUMERIC(12, 2) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(40) NOT NULL,
    adjuster_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE triage_reports (
    id BIGSERIAL PRIMARY KEY,
    claim_id BIGINT NOT NULL UNIQUE REFERENCES claims(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(80) NOT NULL,
    severity_score INTEGER NOT NULL,
    severity_level VARCHAR(20) NOT NULL,
    fraud_risk_score INTEGER NOT NULL,
    fraud_risk_level VARCHAR(20) NOT NULL,
    recommended_action VARCHAR(40) NOT NULL,
    coverage_status VARCHAR(40) NOT NULL,
    coverage_gaps_json TEXT NOT NULL,
    red_flags_json TEXT NOT NULL,
    citations_json TEXT NOT NULL,
    summary TEXT NOT NULL,
    provider VARCHAR(60) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_claims_status ON claims(status);
CREATE INDEX idx_claims_submitted_by ON claims(submitted_by_id);
CREATE INDEX idx_claims_policy ON claims(policy_id);
