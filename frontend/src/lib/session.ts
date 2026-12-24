import "server-only";
import { cookies } from "next/headers";

const COOKIE = "session";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5050/api";

export type User = { id: string; email: string; fullName: string };

export function callApi(path: string, init?: RequestInit) {
  return fetch(`${API_URL}${path}`, {
    ...init,
    signal: AbortSignal.timeout(15_000),
  });
}

/** The signed-in user, or null. Throws when the API cannot be reached. */
export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;

  const response = await callApi("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new Error(`/auth/me returned ${response.status}`);

  const { id, email, fullName } = await response.json();
  return { id, email, fullName };
}

export type Provider = "google" | "apple";

/** The provider's public client ID, or null when the API has it turned off or cannot be reached. */
export async function getClientId(provider: Provider): Promise<string | null> {
  const response = await callApi(`/auth/${provider}`).catch(() => null);
  return response?.ok ? (await response.json()).clientId : null;
}

export async function startSession(token: string) {
  // Only read for the cookie's lifetime; the API verifies the token on every call.
  const { exp } = JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString(),
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(exp * 1000),
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
