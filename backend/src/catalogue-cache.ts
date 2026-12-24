/** How long an answer is used without looking for a newer one. */
const FRESH_SECONDS = 5 * 60;
/** How long an older answer may still be shown while a newer one is fetched. */
const KEEP_SECONDS = 7 * 24 * 60 * 60;

export const isCatalogue = (request: Request) =>
  request.method === "GET" && /^\/api\/catalogue(\/|$)/i.test(new URL(request.url).pathname);

/**
 * Answers catalogue requests from Cloudflare's nearest data centre. An older answer is shown at once and
 * replaced in the background, so readers don't wait while the API wakes up.
 */
export async function serveCatalogue(request: Request, ctx: ExecutionContext, callApi: (request: Request) => Promise<Response>): Promise<Response> {
  const url = new URL(request.url);
  const key = new Request(url.origin + url.pathname.toLowerCase());

  const load = async () => {
    const response = await callApi(new Request(key));
    // The API leaves this header out when an answer must not be kept.
    if (response.ok && response.headers.get("Cache-Control")?.includes("public")) {
      const copy = new Response(response.clone().body, response);
      copy.headers.set("Cache-Control", `public, max-age=${KEEP_SECONDS}`);
      copy.headers.set("X-Stored-At", String(Date.now()));
      copy.headers.delete("Set-Cookie");
      ctx.waitUntil(caches.default.put(key, copy));
    }
    // A course that was taken down must not stay here for days.
    if (response.status === 404) ctx.waitUntil(caches.default.delete(key));
    return response;
  };

  const cached = await caches.default.match(key);
  if (!cached) return load();

  if (Date.now() - Number(cached.headers.get("X-Stored-At")) > FRESH_SECONDS * 1000) {
    ctx.waitUntil(load().then((response) => response.body?.cancel()).catch((error) => console.error("Catalogue refresh failed:", error)));
  }
  const answer = new Response(cached.body, cached);
  answer.headers.set("Cache-Control", "public, max-age=60");
  answer.headers.delete("X-Stored-At");
  answer.headers.set("X-Catalogue-Cache", "HIT");
  return answer;
}
