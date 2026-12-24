"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword } from "@/app/actions";
import { FormError } from "@/components/form-error";
import { PasswordField } from "@/components/password-field";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword.bind(null, token), { errors: {}, email: "" });

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1>Choose a new password</h1>
        <p className="text-muted">You&apos;ll be logged out everywhere else.</p>
      </div>
      <FormError message={state.errors.form} />
      <PasswordField
        name="password"
        label="New password"
        hint="At least 8 characters, with a capital letter, a small letter and a number."
        autoComplete="new-password"
        minLength={8}
        required
        error={state.errors.password}
      />
      <button disabled={pending} className="btn btn-primary min-h-12">
        {pending ? "Saving…" : "Save and log in"}
      </button>
      <Link href="/forgot" className="link self-start">
        Send me a new link
      </Link>
    </form>
  );
}
