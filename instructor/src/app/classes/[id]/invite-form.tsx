"use client";

import { useActionState } from "react";
import { TextArea } from "@/components/text-area";
import { type InviteState, invite } from "../actions";

export function InviteForm({ classId }: { classId: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(
    invite.bind(null, classId),
    { emails: "" },
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <TextArea
        name="emails"
        label="Invite students by email"
        hint="Up to 50 at a time, separated by commas, spaces or new lines."
        rows={3}
        required
        defaultValue={state.emails}
        error={state.error}
      />
      <button disabled={pending} className="btn btn-primary self-start">
        {pending ? "Inviting…" : "Invite"}
      </button>
    </form>
  );
}
