import "server-only";
import { notFound } from "next/navigation";
import { callApiAsUser, requireInstructor } from "@/lib/session";

export type Review = "Draft" | "InReview" | "SentBack" | "Approved";

export type CourseSummary = {
  id: string;
  title: string;
  description: string;
  lectureCount: number;
  priceCents: number;
  review: Review;
  /** Students can see an approved copy of it. */
  isPublic: boolean;
};

export type Lecture = {
  id: string;
  title: string;
  notes: string;
  videoUrl: string | null;
  /** The video is on Edlumio itself, in place of a link. */
  isHosted: boolean;
  /** What the lecture should teach, from the course designer. */
  goal: string;
  /** What the instructor says in the video. Students don't see it. */
  script: string;
  slides: Slide[];
};

export type Slide = { title: string; points: string[] };

export type Course = {
  id: string;
  title: string;
  description: string;
  category: string | null;
  priceCents: number;
  review: Review;
  reviewNote: string | null;
  isPublic: boolean;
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
