-- Seed demo users (password for both accounts: DemoPass123!)
INSERT INTO users (full_name, email, password_hash, role) VALUES
('Maya Patel', 'adjuster@claimscope.ai', '$2b$10$wP/2H4xZ6sA6i1xK7Q3jOe4N2xL8Q2M9Y5nK7zL3rP9mQ1aX8cE6i', 'ADJUSTER'),
('Jordan Rivera', 'user@claimscope.ai', '$2b$10$wP/2H4xZ6sA6i1xK7Q3jOe4N2xL8Q2M9Y5nK7zL3rP9mQ1aX8cE6i', 'USER')
ON CONFLICT (email) DO NOTHING;

-- Seed realistic combined P&C policy
INSERT INTO policies (policy_number, policyholder_name, line_of_business, filename, extracted_text, chunk_count, uploaded_by_id)
VALUES (
    'POL-HO-2026-1001',
    'Jordan Rivera',
    'HOMEOWNERS_AUTO',
    'apex_pc_home_auto_policy.pdf',
    'SECTION 2 - HOMEOWNERS COVERED PERILS (HO-3)
- Clause 2.2 Windstorm & Hail: Covers roof, siding, window, and interior water damage from sudden wind-driven openings. Named storm deductible is 2% ($8,500).
- Clause 2.3 Sudden & Accidental Water Discharge: Covers sudden bursting or rupture of interior plumbing or household appliances. Emergency mitigation reimbursed up to $3,000.
- Clause 2.4 Theft & Vandalism: Jewelry/watches capped at $2,500 unless scheduled separately.
SECTION 3 - HOMEOWNERS EXCLUSIONS & COVERAGE GAPS
- Clause 3.1 Flood & Surface Water Exclusion: Rising floodwaters, storm surge, tidal waves, and surface water runoff are NOT covered. Separate NFIP/private flood insurance is required.
- Clause 3.2 Earth Movement Exclusion: Earthquake and sinkhole collapse are excluded.
- Clause 3.3 Gradual Damage, Rot & Mold: Repeated seepage over 14+ days is excluded; mold capped at $10,000.
SECTION 4 - PERSONAL AUTO COVERAGE & EXCLUSIONS
- Clause 4.1 Collision Coverage: Minus $500 deductible. Rental reimbursement $45/day up to 30 days.
- Clause 4.2 Comprehensive Coverage: Minus $250 deductible. Windshield chip repairs waived to $0 deductible.
SECTION 5 - CLAIMS REPORTING, DUTIES & FRAUD CONDITIONS
- Clause 5.1 Prompt Notice: 30 days for property losses, 24 hours for theft/hit-and-run. Late reporting over 90 days triggers supplemental review.
- Clause 5.3 Documentation Thresholds: Claims over $10,000 require itemized estimates and Sworn Proof of Loss.',
    5,
    (SELECT id FROM users WHERE email = 'adjuster@claimscope.ai')
)
ON CONFLICT (policy_number) DO NOTHING;

-- Seed sample claims & triage reports for an immediate demo dashboard
INSERT INTO claims (claim_number, idempotency_key, policy_id, submitted_by_id, claim_type, incident_date, estimated_amount, description, status)
VALUES
(
    'CLM-2026-1001',
    'seed-idemp-1001',
    (SELECT id FROM policies WHERE policy_number = 'POL-HO-2026-1001'),
    (SELECT id FROM users WHERE email = 'user@claimscope.ai'),
    'HOMEOWNERS',
    '2026-12-10',
    18500.00,
    'Supply line under the kitchen sink suddenly ruptured while out for groceries, flooding the hardwood floor. Water main was shut off immediately and emergency drying fans were placed ($1,200).',
    'IN_REVIEW'
),
(
    'CLM-2026-1002',
    'seed-idemp-1002',
    (SELECT id FROM policies WHERE policy_number = 'POL-HO-2026-1001'),
    (SELECT id FROM users WHERE email = 'user@claimscope.ai'),
    'THEFT',
    '2026-08-20',
    38500.00,
    'Cash and multiple luxury watches disappeared from unlocked bedroom drawer. No signs of forced entry, no police report filed, no receipts, requesting urgent expedited cash payout before leaving the country.',
    'ESCALATED_SIU'
),
(
    'CLM-2026-1003',
    'seed-idemp-1003',
    (SELECT id FROM policies WHERE policy_number = 'POL-HO-2026-1001'),
    (SELECT id FROM users WHERE email = 'user@claimscope.ai'),
    'AUTO',
    '2026-12-18',
    165.00,
    'Small gravel stone kicked up on I-95 left a quarter-sized chip on the passenger side windshield. Repair only.',
    'APPROVED'
)
ON CONFLICT (claim_number) DO NOTHING;

INSERT INTO triage_reports (
    claim_id, idempotency_key, severity_score, severity_level,
    fraud_risk_score, fraud_risk_level, recommended_action, coverage_status,
    coverage_gaps_json, red_flags_json, citations_json, summary, provider
)
VALUES
(
    (SELECT id FROM claims WHERE claim_number = 'CLM-2026-1001'),
    'seed-idemp-1001',
    52, 'MEDIUM',
    18, 'LOW',
    'ADJUSTER_REVIEW', 'PARTIAL_COVERAGE',
    '["Documentation Threshold (Clause 5.3): Claims over $10,000 require itemized estimates and Sworn Proof of Loss."]',
    '[]',
    '[{"clause":"Clause 2.3 Sudden & Accidental Water Discharge","excerpt":"Covers sudden bursting or rupture of interior plumbing or household appliances. Emergency mitigation reimbursed up to $3,000.","relevanceScore":0.91}]',
    'Evaluated HOMEOWNERS claim ($18,500.00) against policy POL-HO-2026-1001. Severity is MEDIUM (52/100) and fraud risk is LOW (18/100). Recommended workflow: Adjuster Review.',
    'local-rag-heuristic'
),
(
    (SELECT id FROM claims WHERE claim_number = 'CLM-2026-1002'),
    'seed-idemp-1002',
    54, 'MEDIUM',
    92, 'HIGH',
    'SIU_ESCALATION', 'PARTIAL_COVERAGE',
    '["Jewelry Sub-Limit (Clause 2.4): Unscheduled jewelry/watches are capped at $2,500.","Documentation Threshold (Clause 5.3): Claims over $10,000 require itemized estimates and Sworn Proof of Loss."]',
    '["Missing police report for theft or hit-and-run event.","Unforced entry reported for high-value theft claim.","No receipts or proof of ownership available for claimed items.","Explicit request for urgent or expedited cash payout.","Late reporting detected (>90 days post-incident)."]',
    '[{"clause":"Clause 2.4 Theft & Vandalism","excerpt":"Jewelry/watches capped at $2,500 unless scheduled separately.","relevanceScore":0.88}]',
    'Evaluated THEFT claim ($38,500.00) against policy POL-HO-2026-1001. Fraud risk is HIGH (92/100). Recommended workflow: SIU Escalation.',
    'local-rag-heuristic'
),
(
    (SELECT id FROM claims WHERE claim_number = 'CLM-2026-1003'),
    'seed-idemp-1003',
    12, 'LOW',
    8, 'LOW',
    'AUTO_APPROVE', 'LIKELY_COVERED',
    '[]',
    '[]',
    '[{"clause":"Clause 4.2 Comprehensive Coverage","excerpt":"Windshield chip repairs waived to $0 deductible.","relevanceScore":0.94}]',
    'Evaluated AUTO claim ($165.00) against policy POL-HO-2026-1001. Severity is LOW (12/100) and fraud risk is LOW (8/100). Recommended workflow: Auto Approve.',
    'local-rag-heuristic'
)
ON CONFLICT (claim_id) DO NOTHING;
