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
    <div className="two-col">
      <div className="card">
        <h3 style={{ marginBottom: "0.35rem" }}>Upload Policy Document</h3>
        <p className="muted" style={{ marginBottom: "1rem" }}>
          Upload a PDF or TXT policy to chunk and index in the FastAPI RAG service.
        </p>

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

        <hr style={{ margin: "1.25rem 0", border: "none", borderTop: "1px solid var(--border)" }} />
        <h4 style={{ marginBottom: "0.6rem" }}>Indexed Policies ({policies.length})</h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {policies.map((p) => (
            <div
              key={p.id}
              style={{
                padding: "0.65rem 0.8rem",
                border: `1px solid ${selectedPolicy === p.policyNumber ? "var(--primary)" : "var(--border)"}`,
                borderRadius: "8px",
                cursor: "pointer",
                background: selectedPolicy === p.policyNumber ? "#eff6ff" : "#fff",
              }}
              onClick={() => setSelectedPolicy(p.policyNumber)}
            >
              <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{p.policyNumber}</div>
              <div className="muted" style={{ fontSize: "0.78rem" }}>
                {p.policyholderName} &bull; {p.filename} &bull; {p.chunkCount} chunks
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column" }}>
        <h3 style={{ marginBottom: "0.35rem" }}>Policy QA Assistant (RAG)</h3>
        <p className="muted" style={{ marginBottom: "0.85rem" }}>
          Active Policy: <strong>{selectedPolicy}</strong>
        </p>

        <div className="chat-history">
          {chat.length === 0 && (
            <div className="muted" style={{ padding: "0.75rem 0" }}>
              Try asking: &ldquo;Is flood damage covered?&rdquo;, &ldquo;What is the deductible for windshield chip repair?&rdquo;, or &ldquo;What is the jewelry theft sub-limit?&rdquo;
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

        <form onSubmit={handleAsk} style={{ display: "flex", gap: "0.5rem", marginTop: "auto" }}>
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
  );
};
