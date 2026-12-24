"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { parsePrice } from "@/lib/price";
import type { Slide } from "@/lib/courses";
import { send, text } from "@/lib/send";
import { callApiAsUser } from "@/lib/session";
import type { Player } from "@/components/hosted-video";

export type CourseState = {
  title: string;
  description: string;
  category: string;
  price: string;
  error?: string;
};
export type LectureState = {
  title: string;
  notes: string;
  videoUrl: string;
  error?: string;
  saved?: boolean;
};

const coursePath = (courseId: string) => `/courses/${encodeURIComponent(courseId)}`;
const lecturePath = (courseId: string, lectureId: string) =>
  `${coursePath(courseId)}/lectures/${encodeURIComponent(lectureId)}`;

export async function saveCourse(
  courseId: string | null,
  _: CourseState,
  form: FormData,
): Promise<CourseState> {
  const course = {
    title: text(form, "title"),
    description: text(form, "description"),
    category: text(form, "category"),
    price: text(form, "price"),
  };
  const priceCents = parsePrice(course.price);
  if (priceCents === null) {
    return { ...course, error: "The price must be between $5 and $500, or 0 for a free course." };
  }
  const body = { title: course.title, description: course.description, category: course.category, priceCents };
  const { id, error } = courseId
    ? await send("PUT", coursePath(courseId), body)
    : await send("POST", "/courses", body);
  if (error) return { ...course, error };
  redirect(coursePath(courseId ?? id!));
}

export type ReviewState = { error?: string };

export async function submitCourse(courseId: string, _: ReviewState, form: FormData): Promise<ReviewState> {
  const { error } = await send("POST", `${coursePath(courseId)}/submit`, {
    acceptedTerms: form.get("acceptedTerms"),
  });
  refresh();
  return { error };
}

export async function withdrawCourse(courseId: string) {
  const { error } = await send("POST", `${coursePath(courseId)}/withdraw`);
  if (error) throw new Error(error);
  refresh();
}

export async function deleteCourse(courseId: string) {
  const { error } = await send("DELETE", coursePath(courseId));
  if (error) throw new Error(error);
  redirect("/dashboard");
}

export async function saveLecture(
  courseId: string,
  lectureId: string | null,
  _: LectureState,
  form: FormData,
): Promise<LectureState> {
  const lecture = {
    title: text(form, "title"),
    notes: text(form, "notes"),
    videoUrl: text(form, "videoUrl"),
  };
  const { error } = lectureId
    ? await send("PUT", lecturePath(courseId, lectureId), lecture)
    : await send("POST", `${coursePath(courseId)}/lectures`, lecture);
  if (error) return { ...lecture, error };
  if (!lectureId) redirect(coursePath(courseId));
  // The form stays open beside the list, so only the list needs the new title.
  refresh();
  return { ...lecture, saved: true };
}

export async function moveLectureUp(courseId: string, lectureId: string) {
  const { error } = await send("POST", `${lecturePath(courseId, lectureId)}/move-up`);
  if (error) throw new Error(error);
  refresh();
}

export async function deleteLecture(courseId: string, lectureId: string) {
  const { error } = await send("DELETE", lecturePath(courseId, lectureId));
  if (error) throw new Error(error);
  redirect(coursePath(courseId));
}

/** Writing takes the AI a while. */
const AI_SECONDS = 85;
const designPath = (courseId: string, lectureId: string) => `/design${lecturePath(courseId, lectureId)}`;

export async function draftNotes(courseId: string, lectureId: string, wishes: string) {
  return send<{ text: string }>("POST", `${designPath(courseId, lectureId)}/notes`, { wishes }, AI_SECONDS);
}

export async function draftScript(courseId: string, lectureId: string, wishes: string) {
  return send<{ script: string; slides: Slide[] }>("POST", `${designPath(courseId, lectureId)}/script`, { wishes }, AI_SECONDS);
}

export async function saveScript(courseId: string, lectureId: string, script: string, slides: Slide[]): Promise<{ error?: string }> {
  const { error } = await send("PUT", `${designPath(courseId, lectureId)}/script`, { script, slides });
  return { error };
}

/** An address that takes one video. The browser sends the file there itself. */
export async function startVideo(courseId: string, lectureId: string) {
  return send<{ uploadUrl: string }>("POST", `${lecturePath(courseId, lectureId)}/video`, undefined, 30);
}

export async function finishVideo(courseId: string, lectureId: string): Promise<{ error?: string }> {
  const { error } = await send("POST", `${lecturePath(courseId, lectureId)}/video/done`, undefined, 30);
  if (error) return { error };
  redirect(lecturePath(courseId, lectureId));
}

export async function removeVideo(courseId: string, lectureId: string) {
  const { error } = await send("DELETE", `${lecturePath(courseId, lectureId)}/video`);
  if (error) throw new Error(error);
  refresh();
}

export async function loadPlayer(courseId: string, lectureId: string): Promise<Player | null> {
  const response = await callApiAsUser(`${lecturePath(courseId, lectureId)}/player`).catch(() => null);
  return response?.ok ? response.json() : null;
}
