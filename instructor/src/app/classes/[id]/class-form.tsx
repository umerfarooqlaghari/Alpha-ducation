"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { type ClassState, saveClass } from "../actions";

export function ClassForm({
  classroom,
  courses,
}: {
  classroom: { id: string; name: string; courseIds: string[] };
  courses: { id: string; title: string }[];
}) {
  const [state, action, pending] = useActionState<ClassState, FormData>(
    saveClass.bind(null, classroom.id),
    { name: classroom.name },
  );

  return (
    <form action={action} className="flex flex-col gap-5">
      <FormError message={state.error} />
      <Field name="name" label="Class name" maxLength={150} required defaultValue={state.name} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-semibold">Courses for this class</legend>
        {courses.length === 0 && (
          <p className="text-muted">You have no courses yet. Create one from your dashboard first.</p>
        )}
        {courses.map((course) => (
          <label key={course.id} className="flex items-start gap-3">
            <input
              type="checkbox"
              name="courseIds"
              value={course.id}
              defaultChecked={classroom.courseIds.includes(course.id)}
              className="mt-0.5 size-5 shrink-0 accent-brand"
            />
            <span className="wrap-anywhere">{course.title}</span>
          </label>
        ))}
      </fieldset>
      <button disabled={pending} className="btn btn-primary self-start">
        {pending ? "Saving…" : "Save class"}
      </button>
    </form>
  );
}
