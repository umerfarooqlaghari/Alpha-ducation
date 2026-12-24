"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp } from "@/app/actions";
import { AuthPage } from "@/components/auth-page";
import { Certificate } from "@/components/certificate";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { PasswordField } from "@/components/password-field";

export function SignupForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(signUp, {
    errors: {},
    email: "",
  });
  const [fullName, setFullName] = useState("");

  return (
    <AuthPage art={<Certificate name={fullName} />}>
      <form action={action} className="flex w-full max-w-sm flex-col gap-5">
        <h1>Create your account</h1>
        <FormError message={state.errors.form} />
        <Field
          name="fullName"
          label="Full name"
          hint="This goes on your certificates."
          autoComplete="name"
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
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
          Already have an account?{" "}
          <Link href="/login" className="link">
            Log in
          </Link>
        </p>
      </form>
    </AuthPage>
  );
}
