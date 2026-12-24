import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const COOKIE = "session";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5050/api";

export type User = {
  id: string;
  email: string;
  fullName: string;
  emailConfirmed: boolean;
  isInstructor: boolean;
  /** Approves courses for Edlumio. */
  isReviewer: boolean;
};

export function callApi(path: string, init?: RequestInit) {
  return fetch(`${API_URL}${path}`, {
    ...init,
    // A sleeping API can take 15 seconds to wake up.
    signal: init?.signal ?? AbortSignal.timeout(30_000),
  });
}

/** Calls the API with the signed-in user's token. The API answers 401 when nobody is signed in. */
export async function callApiAsUser(path: string, init?: RequestInit) {
  const token = (await cookies()).get(COOKIE)?.value;
  const response = await callApi(path, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${token}` },
  });
  // This login began before the account became an instructor, so its token lacks the role. A new login has it.
  if (response.status === 403) redirect("/login");
  return response;
}

/** The signed-in user, or null. Throws when the API cannot be reached. Remembered for one page view. */
export const getUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has(COOKIE)) return null;

  const response = await callApiAsUser("/auth/me");
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new Error(`/auth/me returned ${response.status}`);

  const { id, email, fullName, emailConfirmed, roles, isReviewer } = await response.json();
  return { id, email, fullName, emailConfirmed, isInstructor: roles.includes("Instructor"), isReviewer: isReviewer === true };
});

/** Sends anyone who can't teach yet to the step they are missing. The API checks the role itself. */
export async function requireInstructor(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!user.isInstructor) redirect("/profile");
  return user;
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
