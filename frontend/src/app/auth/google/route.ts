import { type NextRequest, NextResponse } from "next/server";
import { getGoogleClientId } from "@/lib/session";

/** Sends the person to Google, remembering two random values to check when they come back. */
export async function GET(request: NextRequest) {
  const clientId = await getGoogleClientId();
  if (!clientId) {
    return NextResponse.redirect(new URL("/login?error=google", request.url));
  }

  const state = crypto.randomUUID();
  const nonce = crypto.randomUUID();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: new URL("/auth/google/callback", request.url).href,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
  }).toString();

  const response = NextResponse.redirect(url);
  response.cookies.set("google_sign_in", `${state} ${nonce}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth/google",
    maxAge: 600,
  });
  return response;
}
