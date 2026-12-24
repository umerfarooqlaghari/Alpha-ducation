"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { createClass } from "../actions";

export function NewClassForm() {
  const [state, action, pending] = useActionState(createClass, { name: "" });

  return (
    <form action={action} className="flex w-full max-w-2xl flex-col gap-5">
      <FormError message={state.error} />
      <Field
        name="name"
        label="Name"
        hint="Students see this in their invite. For example: Python, Monday evenings."
        maxLength={150}
        required
        defaultValue={state.name}
      />
      <button disabled={pending} className="btn btn-primary self-start">
        {pending ? "Creating…" : "Create class"}
      </button>
    </form>
  );
}
