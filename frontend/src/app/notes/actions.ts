"use server";

import { send } from "@/lib/send";

const lecturePath = (courseId: string, lectureId: string) =>
  `/notes/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}`;

type NoteInput = { text: string; colour: string; videoSeconds: number | null };

export async function addNote(courseId: string, lectureId: string, note: NoteInput): Promise<{ id?: string; error?: string }> {
  const { data, error } = await send<{ id: string }>("POST", lecturePath(courseId, lectureId), note);
  return { id: data?.id, error };
}

export async function changeNote(id: string, note: NoteInput): Promise<{ error?: string }> {
  const { error } = await send("PUT", `/notes/${encodeURIComponent(id)}`, note);
  return { error };
}

export async function deleteNote(id: string): Promise<{ error?: string }> {
  const { error } = await send("DELETE", `/notes/${encodeURIComponent(id)}`);
  return { error };
}
