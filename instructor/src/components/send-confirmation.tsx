"use client";

import { useActionState } from "react";
import { sendConfirmation } from "@/app/actions";

export function SendConfirmation({ email }: { email: string }) {
  const [state, action, pending] = useActionState(sendConfirmation, {});

  return (
    <form action={action} className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p role="status" className="wrap-anywhere">
        {state.sent
          ? `We sent a link to ${email}. It can take a minute to arrive, so check your spam folder too.`
          : (state.error ?? "Confirm your email address to send courses for review and email your students.")}
      </p>
      {!state.sent && (
        <button disabled={pending} className="link min-h-11 cursor-pointer font-semibold">
          {pending ? "Sending…" : "Email me the link"}
        </button>
      )}
    </form>
  );
}
