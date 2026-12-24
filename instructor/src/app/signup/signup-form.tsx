"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/app/actions";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";

export function SignupForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(signUp, {
    errors: {},
    email: "",
  });

  return (
    <div className="grid flex-1 md:grid-cols-2">
      <div className="flex justify-center px-4 py-10 sm:px-6 md:items-center">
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
          <Field
            name="password"
            label="Password"
            type="password"
            hint="At least 8 characters, with a capital letter, a small letter and a number."
            autoComplete="new-password"
            minLength={8}
            required
            error={state.errors.password}
          />
          <button disabled={pending} className="btn btn-primary">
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
      </div>
      <div className="hidden items-center justify-center bg-marker p-10 md:flex">
        <p className="max-w-sm text-4xl leading-tight font-extrabold text-balance">
          Your knowledge, made into a course.
        </p>
      </div>
    </div>
  );
}
