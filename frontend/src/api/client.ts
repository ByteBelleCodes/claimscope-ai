import type {
  AuthResponse,
  Claim,
  ClaimStatus,
  ClaimType,
  DashboardMetrics,
  Policy,
  QaResponse,
  Role,
  UserSummary,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

function getToken(): string | null {
  return localStorage.getItem("claimscope_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.message || err.detail || err.error || message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  register(payload: { fullName: string; email: string; password: string; role: Role }) {
    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<UserSummary>("/api/auth/me");
  },

  getMetrics() {
    return request<DashboardMetrics>("/api/dashboard/metrics");
  },

  listClaims() {
    return request<Claim[]>("/api/claims");
  },

  submitClaim(payload: {
    policyNumber: string;
    claimType: ClaimType;
    incidentDate: string;
    estimatedAmount: number;
    description: string;
    idempotencyKey?: string;
  }) {
    return request<Claim>("/api/claims", {
      method: "POST",
      headers: payload.idempotencyKey
        ? { "Idempotency-Key": payload.idempotencyKey }
        : undefined,
      body: JSON.stringify(payload),
    });
  },

  updateClaimStatus(id: number, status: ClaimStatus, adjusterNotes?: string) {
    return request<Claim>(`/api/claims/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, adjusterNotes }),
    });
  },

  listPolicies() {
    return request<Policy[]>("/api/policies");
  },

  uploadPolicy(formData: FormData) {
    return request<Policy>("/api/policies/upload", {
      method: "POST",
      body: formData,
    });
  },

  askPolicyQuestion(policyNumber: string, question: string) {
    return request<QaResponse>("/api/qa/ask", {
      method: "POST",
      body: JSON.stringify({ policyNumber, question, topK: 4 }),
    });
  },
};
