"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApiAsUser, rememberInvite } from "@/lib/session";

/** Logs in or signs up first, then comes back to the invite. */
export async function continueTo(page: "/login" | "/signup", token: string) {
  await rememberInvite(token);
  redirect(page === "/signup" ? "/signup" : "/login");
}

export async function join(token: string): Promise<string> {
  if (!(await allowed("REQUEST_LIMIT"))) return TOO_MANY;
  try {
    const response = await callApiAsUser(
      `/learning/invites/${encodeURIComponent(token)}/accept`,
      { method: "POST" },
    );
    if (response.status === 401) await continueTo("/login", token);
    if (response.status === 404) return "This invite was cancelled. Ask your instructor for a new one.";
    if (response.status === 409) return (await response.json()).message;
    if (!response.ok) throw new Error(`API returned ${response.status}`);
  } catch (error) {
    unstable_rethrow(error);
    console.error("joining a class failed:", error);
    return "We can't reach the server right now. Try again in a minute.";
  }
  redirect("/learning");
}
