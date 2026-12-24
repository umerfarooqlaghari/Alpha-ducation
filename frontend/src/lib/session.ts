import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";

const COOKIE = "session";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5050/api";

export type User = { id: string; email: string; fullName: string; emailConfirmed: boolean };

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
  return callApi(path, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${token}` },
  });
}

/** The signed-in user, or null. Throws when the API cannot be reached. Remembered for one page view. */
export const getUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has(COOKIE)) return null;

  const response = await callApiAsUser("/auth/me");
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new Error(`/auth/me returned ${response.status}`);

  const { id, email, fullName, emailConfirmed } = await response.json();
  return { id, email, fullName, emailConfirmed };
});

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

const INVITE_COOKIE = "invite";

/** Keeps a class invite while the person logs in or signs up, also through Google or Apple. */
export async function rememberInvite(token: string) {
  (await cookies()).set(INVITE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });
}

const COURSE_COOKIE = "course";

/** Keeps the course that someone wants to buy while they log in or sign up. */
export async function rememberCourse(id: string) {
  (await cookies()).set(COURSE_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });
}

/** Where to go after logging in: back to the course or invite they came from, or to their courses. */
export async function pageAfterLogin() {
  const store = await cookies();
  const course = store.get(COURSE_COOKIE)?.value;
  if (course) {
    store.delete(COURSE_COOKIE);
    return `/courses/${encodeURIComponent(course)}`;
  }
  const token = store.get(INVITE_COOKIE)?.value;
  if (!token) return "/learning";
  store.delete(INVITE_COOKIE);
  return `/join/${encodeURIComponent(token)}`;
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
