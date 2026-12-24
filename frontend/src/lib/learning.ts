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
  priceCents: number;
  lectures: {
    id: string;
    title: string;
    notes: string;
    videoUrl: string | null;
    /** The video is on Edlumio itself. `getPlayer` gives its address. */
    isHosted: boolean;
  }[];
};

async function load<T>(path: string): Promise<T> {
  const response = await callApiAsUser(path);
  if (response.status === 401) redirect("/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

export type BoughtCourse = { id: string; title: string; description: string; lectureCount: number; instructorName: string };

export const getBought = () => load<BoughtCourse[]>("/learning/bought");

/** The address of a player for this student, or null while the video is being prepared. */
export const getPlayer = async (courseId: string, lectureId: string) =>
  (await load<{ url: string | null }>(`/learning/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/player`)).url;

export const getClasses = () => load<LearningClass[]>("/learning/classes");
export const getCourse = (id: string) =>
  load<LearningCourse>(`/learning/courses/${encodeURIComponent(id)}`);
