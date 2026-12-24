"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { TermsCheckbox } from "@/components/terms-checkbox";
import type { Course } from "@/lib/courses";
import { STUDENT_SITE } from "@/lib/sites";
import { type ReviewState, submitCourse, withdrawCourse } from "./actions";

/** Where the course stands on its way to students, and the next step. */
export function ReviewPanel({ course, termsAccepted }: { course: Course; termsAccepted: boolean }) {
  const [state, submit, pending] = useActionState<ReviewState, FormData>(submitCourse.bind(null, course.id), {});
  const live = course.isPublic && (
    <a href={`${STUDENT_SITE}/courses/${course.id}`} className="link self-start">
      See it as students do
    </a>
  );

  if (course.review === "Approved") {
    return (
      <section className="card flex flex-col gap-2">
        <h2>Your course is live</h2>
        <p>You can keep improving it. Students see your changes after another review.</p>
        {live}
      </section>
    );
  }

  if (course.review === "InReview") {
    return (
      <section className="card flex flex-col items-start gap-3">
        <h2>We&apos;re reviewing your course</h2>
        <p>
          You can&apos;t change it until we answer.
          {course.isPublic && " Students see the last approved version until then."}
        </p>
        {live}
        <form action={withdrawCourse.bind(null, course.id)}>
          <button className="btn btn-secondary">Take it back to make changes</button>
        </form>
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-3">
      <h2>
        {course.review === "SentBack"
          ? "We asked for some changes"
          : course.isPublic
            ? "You have changes that students can’t see yet"
            : "Ready to publish?"}
      </h2>
      {course.review === "SentBack" && (
        <blockquote className="rounded-lg bg-blush px-4 py-3 whitespace-pre-line wrap-anywhere">{course.reviewNote}</blockquote>
      )}
      <p className="max-w-[64ch]">
        Send the course to us for review. We check it before it goes on Edlumio. Every lecture needs a video or notes.
      </p>
      {live}
      <form action={submit} className="flex flex-col items-start gap-4">
        {!termsAccepted && <TermsCheckbox />}
        <FormError message={state.error} />
        <button disabled={pending} className="btn btn-primary">
          {pending ? "Sending…" : "Send for review"}
        </button>
      </form>
    </section>
  );
}
