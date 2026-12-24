import "server-only";
import { notFound, redirect } from "next/navigation";
import { callApiAsUser } from "@/lib/session";

export type LearningClass = {
  id: string;
  name: string;
  instructorName: string;
  courses: { id: string; title: string; description: string; lectureCount: number }[];
};

export type LearningCourse = {
  id: string;
  title: string;
  description: string;
  instructorName: string;
  lectures: { id: string; title: string; notes: string; videoUrl: string | null }[];
};

async function load<T>(path: string): Promise<T> {
  const response = await callApiAsUser(path);
  if (response.status === 401) redirect("/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

export const getClasses = () => load<LearningClass[]>("/learning/classes");
export const getCourse = (id: string) =>
  load<LearningCourse>(`/learning/courses/${encodeURIComponent(id)}`);
