"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/app/actions";
import { AuthPage } from "@/components/auth-page";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { PasswordField } from "@/components/password-field";

export function SignupForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(signUp, {
    errors: {},
    email: "",
  });

  return (
    <AuthPage>
      <form action={action} className="flex w-full max-w-sm flex-col gap-5">
        <h1>Create your instructor account</h1>
        <FormError message={state.errors.form} />
        <Field
          name="fullName"
          label="Full name"
          hint="Students see this name on your courses."
          autoComplete="name"
          required
          error={state.errors.fullName}
        />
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
          hint="At least 8 characters, with a capital letter, a small letter and a number."
          autoComplete="new-password"
          minLength={8}
          required
          error={state.errors.password}
        />
        <button disabled={pending} className="btn btn-primary min-h-12">
          {pending ? "Signing up…" : "Sign up"}
        </button>
        {children}
        <p className="text-muted">
          Already have a student or instructor account?{" "}
          <Link href="/login" className="link">
            Log in
          </Link>
        </p>
      </form>
    </AuthPage>
  );
}
