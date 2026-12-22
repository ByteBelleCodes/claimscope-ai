import React from "react";
import { useAuth } from "../context/AuthContext";

export type TabKey = "dashboard" | "submit" | "policies";

interface NavbarProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onChangeTab }) => {
  const { user, logout } = useAuth();
  const initials = user?.fullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="navbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 3l7 3v5c0 4.8-2.8 8-7 10-4.2-2-7-5.2-7-10V6l7-3z" />
            <path d="M8.5 12l2.2 2.2 4.8-5" />
          </svg>
        </span>
        <span className="brand-name">Claim<span>Scope</span> AI</span>
      </div>

      <nav className="nav-links">
        <button
          className={`nav-btn ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => onChangeTab("dashboard")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
          <span>Dashboard</span>
        </button>
        <button
          className={`nav-btn ${activeTab === "submit" ? "active" : ""}`}
          onClick={() => onChangeTab("submit")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 5v14M5 12h14"/></svg>
          <span>Submit claim</span>
        </button>
        <button
          className={`nav-btn ${activeTab === "policies" ? "active" : ""}`}
          onClick={() => onChangeTab("policies")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg>
          <span>Policies &amp; QA</span>
        </button>
      </nav>

      {user && (
        <div className="user-pill">
          <div className="user-avatar">{initials}</div>
          <div className="user-copy">
            <span className="user-name">{user.fullName}</span>
            <span className="role-tag">{user.role === "ADJUSTER" ? "Claims adjuster" : "Policyholder"}</span>
          </div>
          <button className="btn btn-ghost" onClick={logout} title="Sign out" aria-label="Sign out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"/></svg>
          </button>
        </div>
      )}
    </header>
  );
};
