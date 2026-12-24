"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword } from "@/app/actions";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, {});

  if (state.sent) {
    return (
      <div role="status" className="flex w-full max-w-sm flex-col gap-5">
        <h1>Check your email</h1>
        <p>
          If that address has an Edlumio account, we sent it a link to choose a new password. The link works for one
          hour. Check your spam folder too.
        </p>
        <Link href="/login" className="link self-start">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1>Forgot your password?</h1>
        <p className="text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      </div>
      <FormError message={state.error} />
      <Field name="email" label="Email" type="email" autoComplete="email" required />
      <button disabled={pending} className="btn btn-primary min-h-12">
        {pending ? "Sending…" : "Send the link"}
      </button>
      <Link href="/login" className="link self-start">
        Back to log in
      </Link>
    </form>
  );
}
