"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { send, text } from "@/lib/send";

export type CourseState = { title: string; description: string; error?: string };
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
  const course = { title: text(form, "title"), description: text(form, "description") };
  const { id, error } = courseId
    ? await send("PUT", coursePath(courseId), course)
    : await send("POST", "/courses", course);
  if (error) return { ...course, error };
  redirect(coursePath(courseId ?? id!));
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
