import { type NextRequest, NextResponse } from "next/server";

/**
 * Tells the browser what a page may load, so that a script someone smuggles in doesn't run. Next.js reads the
 * nonce from this header and puts it on its own scripts.
 *
 * Still called middleware, because the new name "proxy" needs Node.js, which OpenNext only supports as an experiment.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const development = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${development ? " 'unsafe-eval'" : ""}`,
    // Styles are written on elements in a few places, which a nonce can't allow.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' https://*.videodelivery.net https://*.cloudflarestream.com${development ? " ws:" : ""}`,
    "frame-src https://*.cloudflarestream.com",
    // The recording, before it's uploaded.
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: "/((?!_next/|covers/|.*\\.(?:svg|ico|png|jpg|webp|woff2|txt|xml)$).*)",
};
