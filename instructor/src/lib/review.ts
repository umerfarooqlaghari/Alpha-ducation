import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Review } from "@/lib/courses";
import { callApiAsUser, getUser } from "@/lib/session";

export type ReviewItem = {
  id: string;
  title: string;
  instructorName: string;
  priceCents: number;
  lectureCount: number;
  isPublic?: boolean;
};

export type ReviewCourse = {
  id: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  review: Review;
  isPublic: boolean;
  instructorName: string;
  instructorEmail: string;
  /** Sent back with an approval, so that only what was read is approved. */
  version: string;
  /** How many people bought it. */
  buyers: number;
  lectures: { id: string; title: string; notes: string; videoUrl: string | null; streamId: string | null }[];
};

async function load<T>(path: string): Promise<T> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!user.isReviewer) notFound();
  const response = await callApiAsUser(path);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

export const getReviews = () => load<{ waiting: ReviewItem[]; public: ReviewItem[] }>("/review");
export const getReview = (id: string) => load<ReviewCourse>(`/review/${encodeURIComponent(id)}`);
