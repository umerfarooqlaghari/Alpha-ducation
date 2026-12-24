"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { draftNotes, type LectureState, saveLecture } from "./actions";

export function LectureForm({
  courseId,
  lectureId = null,
  lecture = { title: "", notes: "", videoUrl: "" },
  isPaid = false,
  video,
}: {
  courseId: string;
  lectureId?: string | null;
  lecture?: { title: string; notes: string; videoUrl: string };
  /** Paid courses get help from AI, and can have their videos on Edlumio. */
  isPaid?: boolean;
  /** The lecture's video on Edlumio, shown in place of the link. */
  video?: React.ReactNode;
}) {
  const [state, action, pending] = useActionState<LectureState, FormData>(
    saveLecture.bind(null, courseId, lectureId),
    lecture,
  );
  const [notes, setNotes] = useState(lecture.notes);

  return (
    <form action={action} onReset={(event) => event.preventDefault()} className="flex w-full flex-col gap-5">
      <FormError message={state.error} />
      <Field
        name="title"
        label="Title"
        maxLength={150}
        required
        defaultValue={state.title}
      />
      {video ?? (
        <div className="flex flex-col gap-3">
          <Field
            name="videoUrl"
            label="Video link (optional)"
            hint="A link to your video on YouTube, Vimeo or another site."
            type="url"
            maxLength={500}
            placeholder="https://"
            defaultValue={state.videoUrl}
          />
          {isPaid && lectureId && (
            <Link href={`/courses/${courseId}/lectures/${lectureId}/studio`} className="btn btn-secondary self-start">
              Record or upload a video
            </Link>
          )}
        </div>
      )}
      <TextArea
        name="notes"
        label="Notes (optional)"
        hint="Text that students read with the video, or on its own."
        rows={9}
        maxLength={20000}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      {isPaid && lectureId && <NotesHelp courseId={courseId} lectureId={lectureId} isEmpty={!notes.trim()} onUse={setNotes} />}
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

/** Lets AI write the text. It never replaces what the instructor has until they say so. */
function NotesHelp({
  courseId,
  lectureId,
  isEmpty,
  onUse,
}: {
  courseId: string;
  lectureId: string;
  isEmpty: boolean;
  onUse: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const [wishes, setWishes] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <details className="rounded-xl bg-peach px-5 py-4">
      <summary className="cursor-pointer font-semibold">Write a draft with AI</summary>
      <div className="mt-4 flex flex-col items-start gap-4">
        <div className="w-full">
          {/* No name, so that it isn't saved with the lecture. */}
          <label htmlFor="wishes" className="font-semibold">
            What should it cover? (optional)
          </label>
          <textarea id="wishes" rows={2} maxLength={1000} value={wishes} onChange={(event) => setWishes(event.target.value)} className="input mt-1.5 h-auto py-2.5 leading-normal" />
        </div>
        <FormError message={error} />
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const { text, error } = await draftNotes(courseId, lectureId, wishes);
              setError(error);
              if (text) setDraft(text);
            })
          }
          className="btn btn-secondary"
        >
          {pending ? "Writing…" : draft ? "Write another one" : "Write a draft"}
        </button>
        <p role="status" className="text-[0.9375rem] text-muted">
          {pending && "This takes about 20 seconds."}
        </p>
        {draft && (
          <div className="flex w-full animate-settle flex-col items-start gap-4 rounded-lg bg-white p-4">
            <p className="max-h-80 w-full overflow-y-auto whitespace-pre-line wrap-anywhere">{draft}</p>
            <button
              type="button"
              onClick={() => {
                onUse(draft);
                setDraft(undefined);
              }}
              className="btn btn-primary"
            >
              {isEmpty ? "Use this text" : "Replace my notes with this"}
            </button>
            <p className="text-[0.9375rem] text-muted">Check the facts, and fill in anything in [square brackets]. Then save the lecture.</p>
          </div>
        )}
      </div>
    </details>
  );
}
