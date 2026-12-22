import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types";

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("adjuster@claimscope.ai");
  const [password, setPassword] = useState("DemoPass123!");
  const [role, setRole] = useState<Role>("USER");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(fullName, email, password, role);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.4rem" }}>
          <span className="brand-dot" />
          <h1 style={{ fontSize: "1.45rem" }}>ClaimScope AI</h1>
        </div>
        <p className="muted" style={{ marginBottom: "1.25rem" }}>
          Insurance Claims Triage &amp; Policy QA Platform
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          {mode === "register" && (
            <>
              <div>
                <label>Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Taylor Brooks"
                  required
                />
              </div>
              <div>
                <label>Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  <option value="USER">Policyholder (USER)</option>
                  <option value="ADJUSTER">Claims Adjuster (ADJUSTER)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@claimscope.ai"
              required
            />
          </div>

          <div>
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Working..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: "0.78rem" }}
            onClick={() => {
              setMode("login");
              setEmail("adjuster@claimscope.ai");
              setPassword("DemoPass123!");
            }}
          >
            Demo Adjuster
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: "0.78rem" }}
            onClick={() => {
              setMode("login");
              setEmail("user@claimscope.ai");
              setPassword("DemoPass123!");
            }}
          >
            Demo User
          </button>
        </div>

        <p style={{ textAlign: "center", marginTop: "1.1rem", fontSize: "0.85rem" }} className="muted">
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 600, cursor: "pointer" }}
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
};
