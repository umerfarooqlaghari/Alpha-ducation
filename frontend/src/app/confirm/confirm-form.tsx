"use client";

import { useActionState } from "react";
import { confirmEmail } from "@/app/actions";
import { FormError } from "@/components/form-error";

export function ConfirmForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(confirmEmail.bind(null, token), {});

  return (
    <form action={action} className="flex flex-col gap-5">
      <p className="wrap-anywhere">Is {email} your address?</p>
      <FormError message={state.error} />
      <button disabled={pending} className="btn btn-primary min-h-12">
        {pending ? "Confirming…" : "Yes, confirm it"}
      </button>
    </form>
  );
}
