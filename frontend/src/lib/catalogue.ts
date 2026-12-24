import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Category, CourseSummary } from "@/lib/courses";
import { callApi, callApiAsUser } from "@/lib/session";

export type OpenCourse = {
  id: string;
  title: string;
  description: string;
  category: Category;
  provider: string;
  /** Only the open courses from elsewhere have these two. */
  credit: string | null;
  sourceUrl: string | null;
  priceCents: number;
  lectures: { id: string; title: string; hasNotes: boolean; hasVideo: boolean }[];
};

export type OpenLecture = {
  id: string;
  title: string;
  /** HTML that our own library script wrote and made safe, unless `plainText` is true. */
  notes: string;
  /** An instructor wrote the notes, so they must never be shown as HTML. */
  plainText: boolean;
  /** The course has to be bought first, so there are no notes or video here. */
  locked: boolean;
  videoUrl: string | null;
};

/** Whether this visitor has the course already, and whether it can be bought. */
export async function getOffer(id: string): Promise<{ owned: boolean; canBuy: boolean }> {
  const response = await callApiAsUser(`/payments/courses/${encodeURIComponent(id)}`).catch(() => null);
  return response?.ok ? response.json() : { owned: false, canBuy: false };
}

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
