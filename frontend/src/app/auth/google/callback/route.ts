import { type NextRequest, NextResponse } from "next/server";
import { callApi, startSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const finish = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.url));
    response.cookies.delete({ name: "google_sign_in", path: "/auth/google" });
    return response;
  };
  const params = request.nextUrl.searchParams;
  const [state, nonce] =
    request.cookies.get("google_sign_in")?.value.split(" ") ?? [];

  if (params.get("error") === "access_denied") return finish("/login");

  const code = params.get("code");
  if (!code || !state || params.get("state") !== state) {
    return finish("/login?error=google");
  }

  try {
    const response = await callApi("/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        nonce,
        redirectUri: new URL("/auth/google/callback", request.url).href,
      }),
    });
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    await startSession((await response.json()).token);
  } catch (error) {
    console.error("Google sign-in failed:", error);
    return finish("/login?error=google");
  }

  return finish("/learning");
}
