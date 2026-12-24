"use server";

import { redirect } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApiAsUser, startSession } from "@/lib/session";

export type ProfileState = { headline: string; bio: string; error?: string };

export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const profile = {
    headline: String(form.get("headline") ?? "").trim(),
    bio: String(form.get("bio") ?? "").trim(),
  };
  const acceptedTerms = form.get("acceptedTerms");
  if (!profile.headline || !profile.bio) {
    return { ...profile, error: "Fill in both your headline and your bio." };
  }

  if (!(await allowed("REQUEST_LIMIT"))) return { ...profile, error: TOO_MANY };

  let loggedOut = false;
  try {
    const response = await callApiAsUser("/instructor/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profile, acceptedTerms }),
    });
    loggedOut = response.status === 401;
    if (!loggedOut) {
      if (response.status === 400) {
        const { errors } = await response.json();
        return { ...profile, error: Object.values(errors).flat().join(" ") };
      }
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      // The new token carries the instructor role.
      await startSession((await response.json()).token);
    }
  } catch (error) {
    console.error("saving the profile failed:", error);
    return { ...profile, error: "We couldn't save your profile. Try again in a minute." };
  }

  redirect(loggedOut ? "/login" : "/dashboard");
}
