"use client";

import { type ComponentProps, useState } from "react";
import { Field } from "./field";

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type" | "action">) {
  const [shown, setShown] = useState(false);

  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      action={
        <button
          type="button"
          aria-pressed={shown}
          aria-label="Show password"
          onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 cursor-pointer rounded-lg px-3.5 font-semibold text-brand hover:text-brand-dark"
        >
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}
