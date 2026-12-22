import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Policy, QaResponse } from "../types";

interface ChatMessage {
  role: "user" | "ai";
  text: string;
  meta?: QaResponse;
}

export const PoliciesQaPage: React.FC = () => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [selectedPolicy, setSelectedPolicy] = useState("POL-HO-2026-1001");
  const [policyNumber, setPolicyNumber] = useState("");
  const [policyholderName, setPolicyholderName] = useState("");
  const [lineOfBusiness, setLineOfBusiness] = useState("HOMEOWNERS_AUTO");
  const [file, setFile] = useState<File | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([]);

  const refreshPolicies = async () => {
    try {
      const list = await api.listPolicies();
      setPolicies(list);
      if (list.length > 0 && !list.some((p) => p.policyNumber === selectedPolicy)) {
        setSelectedPolicy(list[0].policyNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load policies.");
    }
  };

  useEffect(() => {
    refreshPolicies();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a PDF or TXT policy file.");
      return;
    }
    setError(null);
    setUploadMsg(null);
    const fd = new FormData();
    fd.append("policyNumber", policyNumber);
    fd.append("policyholderName", policyholderName);
    fd.append("lineOfBusiness", lineOfBusiness);
    fd.append("file", file);
    try {
      const saved = await api.uploadPolicy(fd);
      setUploadMsg(`Uploaded ${saved.policyNumber} (${saved.chunkCount} RAG chunks indexed).`);
      setSelectedPolicy(saved.policyNumber);
      setPolicyNumber("");
      setPolicyholderName("");
      setFile(null);
      await refreshPolicies();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !selectedPolicy) return;
    const q = question.trim();
    setQuestion("");
    setError(null);
    setChat((prev) => [...prev, { role: "user", text: q }]);
    setAsking(true);
    try {
      const resp = await api.askPolicyQuestion(selectedPolicy, q);
      setChat((prev) => [...prev, { role: "ai", text: resp.answer, meta: resp }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "QA request failed.");
    } finally {
      setAsking(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">Knowledge base</div>
          <h1>Policies &amp; QA</h1>
          <p className="muted">Upload policy documents and ask grounded coverage questions.</p>
        </div>
      </div>
      <div className="two-col">
      <div className="card policy-panel">
        <div className="panel-heading">
          <h3>Policy library</h3>
          <p className="muted">Upload and index a PDF or TXT document.</p>
        </div>

        {uploadMsg && <div className="alert alert-success">{uploadMsg}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleUpload} className="form-grid">
          <div>
            <label>Policy Number</label>
            <input
              value={policyNumber}
              onChange={(e) => setPolicyNumber(e.target.value)}
              placeholder="POL-HO-2026-2002"
              required
            />
          </div>
          <div>
            <label>Policyholder Name</label>
            <input
              value={policyholderName}
              onChange={(e) => setPolicyholderName(e.target.value)}
              placeholder="Jordan Rivera"
              required
            />
          </div>
          <div>
            <label>Line of Business</label>
            <select value={lineOfBusiness} onChange={(e) => setLineOfBusiness(e.target.value)}>
              <option value="HOMEOWNERS_AUTO">Homeowners &amp; Auto</option>
              <option value="HOMEOWNERS">Homeowners</option>
              <option value="AUTO">Personal Auto</option>
              <option value="COMMERCIAL">Commercial P&amp;C</option>
            </select>
          </div>
          <div>
            <label>Policy File (PDF / TXT)</label>
            <input
              type="file"
              accept=".pdf,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Upload &amp; Index Policy
          </button>
        </form>

        <hr className="section-divider" />
        <h4 style={{ marginBottom: "10px", fontSize: "12.5px" }}>Indexed policies ({policies.length})</h4>
        <div className="policy-list">
          {policies.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`policy-item ${selectedPolicy === p.policyNumber ? "active" : ""}`}
              onClick={() => setSelectedPolicy(p.policyNumber)}
            >
              <div className="policy-item-name">{p.policyNumber}</div>
              <div className="policy-item-meta">
                {p.policyholderName} &bull; {p.filename} &bull; {p.chunkCount} chunks
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="card qa-panel">
        <div className="qa-header">
          <h3>Policy assistant</h3>
          <p className="muted">Active policy: <strong>{selectedPolicy}</strong></p>
        </div>

        <div className="chat-history">
          {chat.length === 0 && (
            <div className="chat-empty">
              <div className="chat-empty-icon">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5h16v11H8l-4 4V5z"/><path d="M8 9h8M8 12h5"/></svg>
              </div>
              <h4>Ask about this policy</h4>
              <p>Try “Is flood damage covered?” or “What is the deductible for windshield repair?”</p>
            </div>
          )}
          {chat.map((msg, idx) => (
            <div key={idx} className={`chat-bubble ${msg.role === "user" ? "chat-user" : "chat-ai"}`}>
              <div>{msg.text}</div>
              {msg.meta && msg.meta.citations.length > 0 && (
                <div style={{ marginTop: "0.65rem" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#475569" }}>
                    Citations ({msg.meta.provider} &bull; confidence {msg.meta.confidence.toFixed(2)})
                  </div>
                  {msg.meta.citations.map((cit, i) => (
                    <div key={i} className="citation-item">
                      <strong>{cit.clause}</strong>: {cit.excerpt}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {asking && <div className="chat-bubble chat-ai muted">Searching policy clauses...</div>}
        </div>

        <form onSubmit={handleAsk} className="chat-form">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about coverages, exclusions, deductibles..."
            minLength={3}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={asking}>
            Ask
          </button>
        </form>
      </div>
    </div>
    </div>
  );
};
