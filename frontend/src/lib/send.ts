import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApiAsUser } from "@/lib/session";

/** Sends a change to the API. Returns its answer, or a message to show when it didn't work. */
export async function send<T = object>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
  { seconds = 15, missing = "This isn't here any more." } = {},
): Promise<{ data?: T; error?: string }> {
  if (!(await allowed("REQUEST_LIMIT"))) return { error: TOO_MANY };
  try {
    const response = await callApiAsUser(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(seconds * 1000),
    });
    if (response.status === 401) redirect("/login");
    if (response.status === 404) return { error: missing };
    if (response.status === 400) return { error: Object.values((await response.json()).errors).flat().join(" ") };
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return { data: response.status === 204 ? undefined : await response.json() };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`${method} ${path} failed:`, error);
    return { error: "We can't reach the server right now. Try again in a minute." };
  }
}
