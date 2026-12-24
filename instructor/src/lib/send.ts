import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApiAsUser } from "@/lib/session";

export const text = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();

/** Sends a change to the API. Returns its answer, or a message to show when it didn't work. */
export async function send(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
): Promise<{ id?: string; error?: string }> {
  if (!(await allowed("REQUEST_LIMIT"))) return { error: TOO_MANY };
  try {
    const response = await callApiAsUser(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (response.status === 401) redirect("/login");
    if (response.status === 404) return { error: "This was deleted, so it can't be changed." };
    if (response.status === 400) {
      const { errors } = await response.json();
      return {
        error: errors.VideoUrl
          ? "The video link must start with https:// and have no spaces."
          : Object.values(errors).flat().join(" "),
      };
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return response.status === 204 ? {} : await response.json();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`${method} ${path} failed:`, error);
    return { error: "We couldn't save this. Try again in a minute." };
  }
}
