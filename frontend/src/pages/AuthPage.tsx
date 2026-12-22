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
      <section className="auth-showcase">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l7 3v5c0 4.8-2.8 8-7 10-4.2-2-7-5.2-7-10V6l7-3z"/><path d="M8.5 12l2.2 2.2 4.8-5"/></svg>
          </span>
          <span>ClaimScope AI</span>
        </div>
        <div className="auth-story">
          <div className="auth-kicker">Insurance intelligence</div>
          <h1>Claims decisions, <span>made clear.</span></h1>
          <p>Bring policy context, risk signals, and adjuster workflows into one focused workspace.</p>
        </div>
        <div className="auth-proof">
          <div><strong>AI-powered</strong>Risk triage</div>
          <div><strong>Policy aware</strong>Grounded answers</div>
          <div><strong>Adjuster ready</strong>Clear workflows</div>
        </div>
      </section>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-header">
            <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p>{mode === "login" ? "Sign in to open your ClaimScope workspace." : "Set up access for your claims workspace."}</p>
          </div>

          <div className="auth-tabs">
            <button type="button" className={`auth-tab ${mode === "login" ? "active" : ""}`} onClick={() => { setMode("login"); setError(null); }}>Sign in</button>
            <button type="button" className={`auth-tab ${mode === "register" ? "active" : ""}`} onClick={() => { setMode("register"); setError(null); }}>Create account</button>
          </div>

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

          {mode === "login" && (
          <>
          <div className="demo-divider">Demo access</div>
          <div className="demo-grid">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setMode("login");
              setEmail("adjuster@claimscope.ai");
              setPassword("DemoPass123!");
            }}
          >
            Adjuster demo
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setMode("login");
              setEmail("user@claimscope.ai");
              setPassword("DemoPass123!");
            }}
          >
            Policyholder demo
          </button>
          </div>
          </>
          )}
        </div>
      </main>
    </div>
  );
};
