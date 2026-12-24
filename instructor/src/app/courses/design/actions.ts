"use server";

import { redirect } from "next/navigation";
import { send } from "@/lib/send";

export type PlannedLecture = { title: string; goal: string };
export type Plan = { title: string; description: string; category: string; lectures: PlannedLecture[] };

export async function makePlan(request: { topic: string; audience: string; lectureCount: number; wishes: string }) {
  return send<Plan>("POST", "/design/plan", request, 85);
}

export async function createFromPlan(plan: Plan & { priceCents: number }): Promise<{ error?: string }> {
  const { id, error } = await send("POST", "/design/courses", plan);
  if (!id) return { error };
  redirect(`/courses/${encodeURIComponent(id)}`);
}
