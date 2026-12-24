"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { type LectureState, saveLecture } from "./actions";

export function LectureForm({
  courseId,
  lectureId = null,
  lecture = { title: "", notes: "", videoUrl: "" },
}: {
  courseId: string;
  lectureId?: string | null;
  lecture?: { title: string; notes: string; videoUrl: string };
}) {
  const [state, action, pending] = useActionState<LectureState, FormData>(
    saveLecture.bind(null, courseId, lectureId),
    lecture,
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
      <Field
        name="videoUrl"
        label="Video link (optional)"
        hint="A link to your video on YouTube, Vimeo or another site."
        type="url"
        maxLength={500}
        placeholder="https://"
        defaultValue={state.videoUrl}
      />
      <TextArea
        name="notes"
        label="Notes (optional)"
        hint="Text that students read with the video, or on its own."
        rows={9}
        maxLength={20000}
        defaultValue={state.notes}
      />
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : lectureId ? "Save lecture" : "Add lecture"}
        </button>
        <p role="status" className="font-semibold text-[#5f4551]">
          {state.saved && !pending && "Lecture saved"}
        </p>
      </div>
    </form>
  );
}
