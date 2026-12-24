/** The address Cloudflare shows for every request that some Worker sends, whoever owns that Worker. */
const ANY_WORKER = "2a06:98c0:3600::103";
/** Cloudflare adds the name of the domain that such a Worker runs on. */
const OUR_DOMAIN = "edlumio.com";

export type Limits = { LOGIN_LIMIT: RateLimit; REQUEST_LIMIT: RateLimit };

/** One person can use any address in an IPv6 /64, so all of it counts as one. */
export const visitorOf = (request: Request) => {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return ip.includes(":") ? ip.split("::")[0].split(":").slice(0, 4).join(":") : ip;
};

/**
 * The answer for someone who asks too often, or null to go on. Our own sites are let through, because they all
 * share one address here. They limit their visitors themselves, in src/lib/limit.ts of each site.
 */
export async function refuse(request: Request, limits: Limits): Promise<Response | null> {
  if (request.headers.get("CF-Connecting-IP") === ANY_WORKER && request.headers.get("CF-Worker") === OUR_DOMAIN) return null;

  let path = new URL(request.url).pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // Not a path the API has. It still counts.
  }
  const login = request.method !== "GET" && /^\/api\/auth\//i.test(path);
  const { success } = await (login ? limits.LOGIN_LIMIT : limits.REQUEST_LIMIT).limit({ key: visitorOf(request) });
  if (success) return null;
  console.warn("Too many requests", { visitor: visitorOf(request), login });
  return Response.json({ message: "Too many requests. Try again in a minute." }, { status: 429, headers: { "Retry-After": "60" } });
}
