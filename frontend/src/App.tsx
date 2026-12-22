import React, { useState } from "react";
import { Navbar, type TabKey } from "./components/Navbar";
import { useAuth } from "./context/AuthContext";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PoliciesQaPage } from "./pages/PoliciesQaPage";
import { SubmitClaimPage } from "./pages/SubmitClaimPage";

export const App: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");

  if (loading) {
    return <div style={{ padding: "3rem", textAlign: "center" }}>Loading ClaimScope AI...</div>;
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell">
      <Navbar activeTab={activeTab} onChangeTab={setActiveTab} />
      <main className="container">
        {activeTab === "dashboard" && <DashboardPage />}
        {activeTab === "submit" && <SubmitClaimPage onSubmitted={() => setActiveTab("dashboard")} />}
        {activeTab === "policies" && <PoliciesQaPage />}
      </main>
    </div>
  );
};

export default App;
