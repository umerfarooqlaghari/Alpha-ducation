"use server";

import type { Player } from "@/components/hosted-video";
import { callApiAsUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { send, text } from "@/lib/send";

export type AnswerState = { note: string; error?: string };

const path = (id: string, action: string) => `/review/${encodeURIComponent(id)}/${action}`;

export async function approve(id: string, version: string): Promise<AnswerState> {
  const { error } = await send("POST", path(id, "approve"), { version });
  if (error) return { note: "", error };
  redirect("/review");
}

export async function sendBack(id: string, action: "send-back" | "take-down", _: AnswerState, form: FormData): Promise<AnswerState> {
  const note = text(form, "note");
  if (!note) return { note, error: "Tell the instructor why." };
  const { error } = await send("POST", path(id, action), { note });
  if (error) return { note, error };
  redirect("/review");
}

export async function loadReviewPlayer(courseId: string, lectureId: string): Promise<Player | null> {
  const response = await callApiAsUser(
    `/review/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/player`,
  ).catch(() => null);
  return response?.ok ? response.json() : null;
}
