import "server-only";
import { notFound } from "next/navigation";
import { callApiAsUser, requireInstructor } from "@/lib/session";

export type CourseSummary = {
  id: string;
  title: string;
  description: string;
  lectureCount: number;
};

export type Lecture = {
  id: string;
  title: string;
  notes: string;
  videoUrl: string | null;
};

export type Course = {
  id: string;
  title: string;
  description: string;
  lectures: Lecture[];
};

/** Loads something of the instructor's own. Shows the "not found" page when it isn't theirs or is gone. */
export async function load<T>(path: string): Promise<T> {
  await requireInstructor();
  const response = await callApiAsUser(path);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

export const getCourses = () => load<CourseSummary[]>("/courses");
export const getCourse = (id: string) =>
  load<Course>(`/courses/${encodeURIComponent(id)}`);
