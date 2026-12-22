import React from "react";
import type { ClaimStatus } from "../types";

export const StatusBadge: React.FC<{ status: ClaimStatus }> = ({ status }) => {
  const cls =
    status === "APPROVED"
      ? "badge-approved"
      : status === "ESCALATED_SIU"
      ? "badge-siu"
      : status === "IN_REVIEW"
      ? "badge-review"
      : status === "DENIED" || status === "CLOSED"
      ? "badge-denied"
      : "badge-triaging";

  return <span className={`badge ${cls}`}>{status.replace(/_/g, " ")}</span>;
};
