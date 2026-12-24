import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";

type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

export const TOO_MANY = "That was a lot of tries. Wait a minute, then try again.";

/**
 * True when this visitor may go on. "LOGIN_LIMIT" is for anything that tries a password or makes an account,
 * "REQUEST_LIMIT" for other changes. The numbers are in wrangler.jsonc.
 */
export async function allowed(limit: "LOGIN_LIMIT" | "REQUEST_LIMIT"): Promise<boolean> {
  // Outside Cloudflare, so while developing, there are no counters.
  if (process.env.NODE_ENV !== "production") return true;
  const ip = (await headers()).get("cf-connecting-ip") ?? "unknown";
  // One person can use any address in an IPv6 /64, so all of it counts as one.
  const key = ip.includes(":") ? ip.split("::")[0].split(":").slice(0, 4).join(":") : ip;
  try {
    const { env } = await getCloudflareContext({ async: true });
    const { success } = await (env as unknown as Record<string, Limiter>)[limit].limit({ key });
    if (!success) console.warn("Too many requests", { visitor: key, limit });
    return success;
  } catch (error) {
    // The API still locks an account after 5 wrong passwords, so logging in goes on when the counter is broken.
    console.error("The rate limit doesn't work:", error);
    return true;
  }
}
