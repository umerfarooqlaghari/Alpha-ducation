"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { join } from "./actions";

export function JoinForm({ token }: { token: string }) {
  const [error, action, pending] = useActionState(join.bind(null, token), "");

  return (
    <form action={action} className="flex flex-col gap-5">
      <FormError message={error} />
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Joining…" : "Join class"}
      </button>
    </form>
  );
}
