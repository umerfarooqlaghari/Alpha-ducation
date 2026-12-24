"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn } from "@/app/actions";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { PasswordField } from "@/components/password-field";

export function LoginForm({
  children,
  error,
}: {
  children: React.ReactNode;
  error?: string;
}) {
  const [state, action, pending] = useActionState(logIn, {
    errors: { form: error },
    email: "",
  });

  return (
    <form
      action={action}
      className="flex w-full max-w-sm flex-col gap-5"
    >
      <div className="flex flex-col gap-2">
        <h1>Log in to teach</h1>
        <p className="text-muted">
          Your student account works here too. Use the same login.
        </p>
      </div>
      <FormError message={state.errors.form} />
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.email}
        error={state.errors.email}
      />
      <PasswordField
        name="password"
        label="Password"
        autoComplete="current-password"
        required
        error={state.errors.password}
      />
      <Link href="/forgot" className="link -mt-2 self-start">
        Forgot your password?
      </Link>
      <button disabled={pending} className="btn btn-primary min-h-12">
        {pending ? "Logging in…" : "Log in"}
      </button>
      {children}
      <p className="text-muted">
        New here?{" "}
        <Link href="/signup" className="link">
          Sign up
        </Link>
      </p>
    </form>
  );
}
