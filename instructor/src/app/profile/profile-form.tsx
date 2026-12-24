"use client";

import { useActionState, useState } from "react";
import { CourseCover } from "@/components/course-cover";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TermsCheckbox } from "@/components/terms-checkbox";
import { TextArea } from "@/components/text-area";
import { type ProfileState, saveProfile } from "./actions";

export function ProfileForm({
  isNew,
  fullName,
  profile,
  termsAccepted,
}: {
  isNew: boolean;
  fullName: string;
  profile: { headline: string; bio: string };
  termsAccepted: boolean;
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    saveProfile,
    profile,
  );

  const [typed, setTyped] = useState(profile);

  return (
    <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
      {/* React resets the form after each try, which would clear the choices when something was wrong. */}
      <form action={action} onReset={(event) => event.preventDefault()} className="flex min-w-0 max-w-2xl flex-[1_1_24rem] flex-col gap-6">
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
          value={typed.headline}
          onChange={(event) => setTyped({ ...typed, headline: event.target.value })}
        />
        <TextArea
          name="bio"
          label="About you"
          hint="Your experience, and what students can learn from you."
          rows={6}
          maxLength={2000}
          required
          value={typed.bio}
          onChange={(event) => setTyped({ ...typed, bio: event.target.value })}
        />
        {!termsAccepted && <TermsCheckbox />}
        <button disabled={pending} className="btn btn-primary self-start">
          {pending ? "Saving…" : isNew ? "Start teaching" : "Save profile"}
        </button>
      </form>
      <section className="flex min-w-0 flex-[0_1_21rem] max-sm:basis-full flex-col gap-3">
        <h2 className="text-lg">How students see you</h2>
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <CourseCover cover="waves" className="h-26" />
          <div className="relative flex flex-col gap-2 px-6 pb-7">
            <span
              aria-hidden
              className="-mt-9 flex size-18 items-center justify-center rounded-full border-4 border-white bg-[#ffd8bf] text-2xl font-bold uppercase"
            >
              {Array.from(fullName)[0]}
            </span>
            <p className="text-[1.375rem] leading-tight font-bold tracking-tight wrap-anywhere">{fullName}</p>
            <p className="font-semibold wrap-anywhere text-brand">{typed.headline || "Your headline"}</p>
            <p className="whitespace-pre-line wrap-anywhere text-[#5f4551]">
              {typed.bio || "What you write about yourself shows here."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
