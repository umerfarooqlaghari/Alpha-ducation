"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { type ProfileState, saveProfile } from "./actions";

export function ProfileForm({
  isNew,
  fullName,
  profile,
}: {
  isNew: boolean;
  fullName: string;
  profile: { headline: string; bio: string };
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    saveProfile,
    profile,
  );

  return (
    <form action={action} className="flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1>{isNew ? "Set up your instructor profile" : "Your instructor profile"}</h1>
        <p className="text-muted wrap-anywhere">
          Students will see this with your name, {fullName}.
          {isNew && " Your account keeps working on the student site too."}
        </p>
      </div>
      <FormError message={state.error} />
      <Field
        name="headline"
        label="Headline"
        hint="What you do, in one line. For example: Data analyst and Python teacher."
        maxLength={120}
        required
        defaultValue={state.headline}
      />
      <TextArea
        name="bio"
        label="About you"
        hint="Your experience, and what students can learn from you."
        rows={6}
        maxLength={2000}
        required
        defaultValue={state.bio}
      />
      <button disabled={pending} className="btn btn-primary self-start">
        {pending ? "Saving…" : isNew ? "Start teaching" : "Save profile"}
      </button>
    </form>
  );
}
