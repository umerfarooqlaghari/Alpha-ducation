import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Category, CourseSummary } from "@/lib/courses";
import { callApi } from "@/lib/session";

export type OpenCourse = {
  id: string;
  title: string;
  description: string;
  category: Category;
  provider: string;
  credit: string;
  sourceUrl: string;
  lectures: { id: string; title: string; hasNotes: boolean; hasVideo: boolean }[];
};

/** `notes` is HTML that our own library script wrote and made safe. */
export type OpenLecture = { id: string; title: string; notes: string; videoUrl: string | null };

/** The open courses, or null when the API can't be reached. */
export async function getCatalogue(): Promise<CourseSummary[] | null> {
  try {
    const response = await callApi("/catalogue");
    if (!response.ok) throw new Error(`/catalogue returned ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error("Loading the catalogue failed:", error);
    return null;
  }
}

async function load<T>(path: string): Promise<T> {
  const response = await callApi(path);
  // The API answers 404 to an ID that isn't in its format, too.
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

// Remembered for one page view, because the page and its title both ask.
export const getOpenCourse = cache((id: string) =>
  load<OpenCourse>(`/catalogue/${encodeURIComponent(id)}`),
);

export const getOpenLecture = (courseId: string, id: string) =>
  load<OpenLecture>(`/catalogue/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(id)}`);
