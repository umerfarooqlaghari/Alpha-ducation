import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { allowed } from "@/lib/limit";
import {
  callApi,
  getClientId,
  pageAfterLogin,
  type Provider,
  startSession,
} from "@/lib/session";

const AUTHORIZE_URL: Record<Provider, string> = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  apple: "https://appleid.apple.com/auth/authorize",
};

const redirectUri = (provider: Provider, request: NextRequest) =>
  new URL(`/auth/${provider}/callback`, request.url).href;

/** Sends the person to the provider, remembering two random values to check when they come back. */
export async function startSignIn(
  provider: Provider,
  request: NextRequest,
  extra: Record<string, string>,
) {
  const clientId = await getClientId(provider);
  if (!clientId) {
    return NextResponse.redirect(new URL(`/login?error=${provider}`, request.url));
  }

  const state = crypto.randomUUID();
  const nonce = crypto.randomUUID();
  const url = new URL(AUTHORIZE_URL[provider]);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(provider, request),
    response_type: "code",
    state,
    nonce,
    ...extra,
  }).toString();

  const response = NextResponse.redirect(url);
  response.cookies.set(`${provider}_sign_in`, `${state} ${nonce}`, {
    httpOnly: true,
    // Apple comes back with a cross-site POST, and browsers only send "none" cookies with those.
    secure: provider === "apple" || process.env.NODE_ENV === "production",
    sameSite: provider === "apple" ? "none" : "lax",
    path: `/auth/${provider}`,
    maxAge: 600,
  });
  return response;
}

/** Checks the provider's answer, then logs the person in. */
export async function finishSignIn(
  provider: Provider,
  request: NextRequest,
  answer: { get(name: string): unknown },
  name?: string,
) {
  const finish = (path: string) => {
    // 303 turns Apple's POST into a normal page visit.
    const response = NextResponse.redirect(new URL(path, request.url), 303);
    response.cookies.delete({
      name: `${provider}_sign_in`,
      path: `/auth/${provider}`,
    });
    return response;
  };
  const [state, nonce] =
    request.cookies.get(`${provider}_sign_in`)?.value.split(" ") ?? [];

  const cancelled = ["access_denied", "user_cancelled_authorize"];
  if (cancelled.includes(String(answer.get("error")))) return finish("/login");

  const code = answer.get("code");
  if (!code || !state || answer.get("state") !== state) {
    return finish(`/login?error=${provider}`);
  }

  if (!(await allowed("LOGIN_LIMIT"))) return finish(`/login?error=${provider}`);

  try {
    const response = await callApi(`/auth/${provider}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        nonce,
        redirectUri: redirectUri(provider, request),
        name,
      }),
    });
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    await startSession((await response.json()).token);
  } catch (error) {
    console.error(`${provider} sign-in failed:`, error);
    return finish(`/login?error=${provider}`);
  }

  return finish(await pageAfterLogin());
}
