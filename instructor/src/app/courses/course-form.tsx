"use client";

import { useActionState } from "react";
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

  return (
    <form action={action} className="flex w-full flex-col gap-5">
      <FormError message={state.error} />
      <Field
        name="title"
        label="Title"
        maxLength={150}
        required
        defaultValue={state.title}
      />
      <TextArea
        name="description"
        label="Description"
        hint="What students will be able to do by the end."
        rows={5}
        maxLength={2000}
        required
        defaultValue={state.description}
      />
      <button disabled={pending} className="btn btn-primary self-start">
        {pending ? "Saving…" : courseId ? "Save course" : "Create course"}
      </button>
    </form>
  );
}
