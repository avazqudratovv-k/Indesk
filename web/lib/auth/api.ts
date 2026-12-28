import { apiClient } from "@/lib/api/client";
import type { User } from "@/lib/types";

// Auth endpoints never trigger a refresh on 401: a wrong password is an answer, not an expired session.
const noRefresh = { refreshOn401: false } as const;

export function signup(input: { email: string; password: string; displayName: string; lang: "en" | "ko" }): Promise<User> {
  return apiClient().request<User>("/api/auth/signup", {
    ...noRefresh,
    method: "POST",
    json: { email: input.email, password: input.password, display_name: input.displayName, lang: input.lang },
  });
}

export function login(input: { email: string; password: string }): Promise<User> {
  return apiClient().request<User>("/api/auth/login", { ...noRefresh, method: "POST", json: input });
}

// A new account for this visitor only; the server names it and signs it in.
export function guestLogin(lang: "en" | "ko"): Promise<User> {
  return apiClient().request<User>("/api/auth/guest", { ...noRefresh, method: "POST", json: { lang } });
}

export function logout(): Promise<undefined> {
  return apiClient().request("/api/auth/logout", { ...noRefresh, method: "POST" });
}

export function fetchMe(): Promise<User> {
  return apiClient().request<User>("/api/me");
}

// 202 with an empty body, whether or not the account exists. Never says if an email was sent.
export function forgotPassword(input: { email: string; lang: "en" | "ko" }): Promise<undefined> {
  return apiClient().request("/api/auth/password/forgot", { ...noRefresh, method: "POST", json: input });
}

// 204 on success; RESET_TOKEN_INVALID (400) for every bad token. The token is passed through, never kept.
export function resetPassword(input: { token: string; newPassword: string }): Promise<undefined> {
  return apiClient().request("/api/auth/password/reset", {
    ...noRefresh,
    method: "POST",
    json: { token: input.token, new_password: input.newPassword },
  });
}

// 204 on success; VERIFY_TOKEN_INVALID (400) for every bad token. The token is passed through, never kept.
export function confirmEmail(token: string): Promise<undefined> {
  return apiClient().request("/api/auth/verify/confirm", { ...noRefresh, method: "POST", json: { token } });
}

// Signed in only (a 401 here is a real expired session, so the normal refresh applies). 204 also when already verified.
export function resendVerification(): Promise<undefined> {
  return apiClient().request("/api/auth/verify/resend", { method: "POST" });
}
