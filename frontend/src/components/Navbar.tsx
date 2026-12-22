import React from "react";
import { useAuth } from "../context/AuthContext";

export type TabKey = "dashboard" | "submit" | "policies";

interface NavbarProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onChangeTab }) => {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="brand">
        <span className="brand-dot" />
        <span>ClaimScope AI</span>
      </div>

      <nav className="nav-links">
        <button
          className={`nav-btn ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => onChangeTab("dashboard")}
        >
          Triage Dashboard
        </button>
        <button
          className={`nav-btn ${activeTab === "submit" ? "active" : ""}`}
          onClick={() => onChangeTab("submit")}
        >
          Submit Claim
        </button>
        <button
          className={`nav-btn ${activeTab === "policies" ? "active" : ""}`}
          onClick={() => onChangeTab("policies")}
        >
          Policies &amp; QA
        </button>
      </nav>

      {user && (
        <div className="user-pill">
          <span>{user.fullName}</span>
          <span className="role-tag">{user.role}</span>
          <button className="btn btn-ghost" onClick={logout}>
            Sign Out
          </button>
        </div>
      )}
    </header>
  );
};
