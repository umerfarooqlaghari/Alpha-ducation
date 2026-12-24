"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { callApiAsUser } from "@/lib/session";

export type CourseState = { title: string; description: string; error?: string };
export type LectureState = { title: string; notes: string; videoUrl: string; error?: string };

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

const coursePath = (courseId: string) => `/courses/${encodeURIComponent(courseId)}`;
const lecturePath = (courseId: string, lectureId: string) =>
  `${coursePath(courseId)}/lectures/${encodeURIComponent(lectureId)}`;

/** Sends a change to the API. Returns its answer, or a message to show when it didn't work. */
async function send(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
): Promise<{ id?: string; error?: string }> {
  try {
    const response = await callApiAsUser(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (response.status === 401) redirect("/login");
    if (response.status === 404) return { error: "This was deleted, so it can't be changed." };
    if (response.status === 400) {
      const { errors } = await response.json();
      return {
        error: errors.VideoUrl
          ? "The video link must start with https:// and have no spaces."
          : Object.values(errors).flat().join(" "),
      };
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return response.status === 204 ? {} : await response.json();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`${method} ${path} failed:`, error);
    return { error: "We couldn't save this. Try again in a minute." };
  }
}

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
  redirect(coursePath(courseId));
}

export async function moveLectureUp(courseId: string, lectureId: string) {
  const { error } = await send("POST", `${lecturePath(courseId, lectureId)}/move-up`);
  if (error) throw new Error(error);
  redirect(coursePath(courseId));
}

export async function deleteLecture(courseId: string, lectureId: string) {
  const { error } = await send("DELETE", lecturePath(courseId, lectureId));
  if (error) throw new Error(error);
  redirect(coursePath(courseId));
}
