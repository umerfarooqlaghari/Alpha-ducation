"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { approve, sendBack } from "./actions";

/** Approve or send back a waiting course, or take down a live one. */
export function AnswerForm({ id, version, waiting }: { id: string; version: string; waiting: boolean }) {
  const [approval, approveAction, approving] = useActionState(approve.bind(null, id, version), { note: "" });
  const [answer, answerAction, answering] = useActionState(sendBack.bind(null, id, waiting ? "send-back" : "take-down"), { note: "" });

  return (
    <section className="card flex max-w-4xl flex-col gap-6">
      {waiting && (
        <form action={approveAction} className="flex flex-col items-start gap-3">
          <h2>Approve</h2>
          <p>The course goes on Edlumio within about five minutes.</p>
          <FormError message={approval.error} />
          <button disabled={approving} className="btn btn-primary">
            {approving ? "Approving…" : "Approve and publish"}
          </button>
        </form>
      )}
      <form action={answerAction} className={`flex flex-col gap-3 ${waiting ? "border-t border-line pt-6" : ""}`}>
        <h2>{waiting ? "Ask for changes" : "Take it down"}</h2>
        <FormError message={answer.error} />
        <TextArea
          name="note"
          label="What the instructor will read"
          hint={waiting ? "Say what to change." : "Students lose access to the course. Say why, and what would bring it back."}
          rows={4}
          maxLength={1000}
          required
          defaultValue={answer.note}
        />
        <button disabled={answering} className={`btn self-start ${waiting ? "btn-secondary" : "bg-danger text-white hover:bg-[#7f1813]"}`}>
          {answering ? "Sending…" : waiting ? "Send back" : "Take down the course"}
        </button>
      </form>
    </section>
  );
}
