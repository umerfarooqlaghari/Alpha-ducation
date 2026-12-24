"use server";

import { redirect } from "next/navigation";
import { send } from "@/lib/send";
import { getUser, rememberCourse } from "@/lib/session";

/** Opens Stripe's payment page. Card details are only ever typed there. */
export async function buyCourse(id: string): Promise<{ error?: string }> {
  if (!(await getUser().catch(() => null))) {
    await rememberCourse(id);
    redirect("/signup");
  }
  const { data, error } = await send<{ url: string }>("POST", `/payments/courses/${encodeURIComponent(id)}/checkout`, undefined, {
    seconds: 30,
    missing: "This course isn't for sale right now.",
  });
  if (!data) return { error };
  redirect(data.url || `/learning/courses/${encodeURIComponent(id)}`);
}
