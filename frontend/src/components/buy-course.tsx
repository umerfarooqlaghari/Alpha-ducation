"use client";

import { useActionState } from "react";
import { buyCourse } from "@/app/courses/actions";
import { FormError } from "./form-error";

export function BuyCourse({ courseId, price }: { courseId: string; price: string }) {
  const [state, action, pending] = useActionState(buyCourse.bind(null, courseId), {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <FormError message={state.error} />
      <button disabled={pending} className="btn btn-primary min-h-12 px-7">
        {pending ? "Opening the payment page…" : `Buy for ${price}`}
      </button>
    </form>
  );
}
