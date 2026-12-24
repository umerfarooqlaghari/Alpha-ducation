"use client";

import { useActionState, useState } from "react";
import { CourseCover, coverFor } from "@/components/course-cover";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { type CourseState, saveCourse } from "./actions";

export function CourseForm({
  courseId = null,
  course = { title: "", description: "" },
}: {
  courseId?: string | null;
  course?: { title: string; description: string };
}) {
  const [state, action, pending] = useActionState<CourseState, FormData>(
    saveCourse.bind(null, courseId),
    course,
  );

  const [typed, setTyped] = useState(course);

  return (
    <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
      <form action={action} className="flex min-w-0 max-w-2xl flex-[1_1_24rem] flex-col gap-5">
        <FormError message={state.error} />
        <Field
          name="title"
          label="Title"
          maxLength={150}
          required
          value={typed.title}
          onChange={(event) => setTyped({ ...typed, title: event.target.value })}
        />
        <TextArea
          name="description"
          label="Description"
          hint="What students will be able to do by the end."
          rows={5}
          maxLength={2000}
          required
          value={typed.description}
          onChange={(event) => setTyped({ ...typed, description: event.target.value })}
        />
        <button disabled={pending} className="btn btn-primary self-start">
          {pending ? "Saving…" : courseId ? "Save course" : "Create course"}
        </button>
      </form>
      <section className="flex min-w-0 flex-[0_1_20rem] max-sm:basis-full flex-col gap-3">
        <h2 className="text-lg">How students see it</h2>
        {courseId && <CourseCover cover={coverFor(courseId)} className="aspect-16/10 rounded-xl" />}
        <p className="text-[1.1875rem] leading-snug font-bold tracking-tight wrap-anywhere">
          {typed.title || "Your course title"}
        </p>
        <p className="whitespace-pre-line wrap-anywhere text-[#5f4551]">
          {typed.description || "Your description shows here as you type."}
        </p>
      </section>
    </div>
  );
}
