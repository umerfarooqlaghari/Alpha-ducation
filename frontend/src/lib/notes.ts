import "server-only";
import { redirect } from "next/navigation";
import { callApiAsUser, getUser } from "@/lib/session";

export type Note = {
  id: string;
  text: string;
  colour: string;
  /** The moment in the video that it's about. */
  videoSeconds: number | null;
};

export type ListedNote = Note & {
  courseId: string;
  courseTitle: string;
  lectureId: string;
  lectureTitle: string;
  /** Anyone can read the course, so its page is the public one. */
  isOpen: boolean;
};

/** The student's notes on one lecture, or null when nobody is logged in or the API can't be reached. */
export async function getNotes(courseId: string, lectureId: string): Promise<Note[] | null> {
  if (!(await getUser().catch(() => null))) return null;
  const response = await callApiAsUser(
    `/notes/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}`,
  ).catch(() => null);
  return response?.ok ? response.json() : null;
}

export async function getAllNotes(): Promise<ListedNote[]> {
  const response = await callApiAsUser("/notes");
  if (response.status === 401) redirect("/login");
  if (!response.ok) throw new Error(`/notes returned ${response.status}`);
  return response.json();
}
