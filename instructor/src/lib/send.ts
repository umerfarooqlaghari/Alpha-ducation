import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApiAsUser } from "@/lib/session";

export const text = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();

type Answer<T> = Partial<T> & { error?: string };

/** Sends a change to the API. Returns its answer, or a message to show when it didn't work. */
export async function send<T = { id?: string }>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
  seconds = 30,
): Promise<Answer<T>> {
  if (!(await allowed("REQUEST_LIMIT"))) return { error: TOO_MANY } as Answer<T>;
  try {
    const response = await callApiAsUser(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(seconds * 1000),
    });
    if (response.status === 401) redirect("/login");
    if (response.status === 404) return { error: "This was deleted, so it can't be changed." } as Answer<T>;
    if (response.status === 400) {
      const { errors } = await response.json();
      return {
        error: errors.VideoUrl
          ? "The video link must start with https:// and have no spaces."
          : Object.values(errors).flat().join(" "),
      } as Answer<T>;
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return response.status === 204 ? ({} as Answer<T>) : await response.json();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`${method} ${path} failed:`, error);
    return { error: "We couldn't do this right now. Try again in a minute." } as Answer<T>;
  }
}
