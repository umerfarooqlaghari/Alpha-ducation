"use client";

import { useActionState, useState } from "react";
import { CourseCover, coverFor } from "@/components/course-cover";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { TextArea } from "@/components/text-area";
import { parsePrice, priceLabel, shareLabel } from "@/lib/price";
import { INSTRUCTOR_SHARE } from "@/lib/terms";
import { type CourseState, saveCourse } from "./actions";

export function CourseForm({
  courseId = null,
  course = { title: "", description: "", category: "", price: "" },
}: {
  courseId?: string | null;
  course?: { title: string; description: string; category: string; price: string };
}) {
  const [state, action, pending] = useActionState<CourseState, FormData>(
    saveCourse.bind(null, courseId),
    course,
  );

  const [typed, setTyped] = useState(course);
  const cents = parsePrice(typed.price);

  return (
    <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
      {/* React resets the form after each try, which would clear the choices when something was wrong. */}
      <form action={action} onReset={(event) => event.preventDefault()} className="flex min-w-0 max-w-2xl flex-[1_1_24rem] flex-col gap-5">
        <FormError message={state.error} />
        <Field
          name="title"
          label="Title"
          maxLength={150}
          required
          value={typed.title}
          onChange={(event) => setTyped({ ...typed, title: event.target.value })}
        />
        <TextArea
          name="description"
          label="Description"
          hint="What students will be able to do by the end."
          rows={5}
          maxLength={2000}
          required
          value={typed.description}
          onChange={(event) => setTyped({ ...typed, description: event.target.value })}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="category" className="font-semibold">
              Category
            </label>
            <select
              id="category"
              name="category"
              required
              className="input"
              value={typed.category}
              onChange={(event) => setTyped({ ...typed, category: event.target.value })}
            >
              <option value="" disabled>
                Pick one
              </option>
              {["Design", "Development", "Data science", "Business", "Finance", "Marketing"].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </div>
          <Field
            name="price"
            label="Price in US dollars"
            hint={
              cents
                ? `You get about ${shareLabel(cents)} of each sale (${INSTRUCTOR_SHARE}%), before card fees and tax.`
                : cents === 0
                  ? "Free for everyone."
                  : "From $5 to $500, or 0 for a free course."
            }
            inputMode="decimal"
            autoComplete="off"
            required
            value={typed.price}
            onChange={(event) => setTyped({ ...typed, price: event.target.value })}
          />
        </div>
        <button disabled={pending} className="btn btn-primary self-start">
          {pending ? "Saving…" : courseId ? "Save course" : "Create course"}
        </button>
      </form>
      <section className="flex min-w-0 flex-[0_1_20rem] max-sm:basis-full flex-col gap-3">
        <h2 className="text-lg">How students see it</h2>
        {courseId && <CourseCover cover={coverFor(courseId)} className="aspect-16/10 rounded-xl" />}
        <p className="text-[1.1875rem] leading-snug font-bold tracking-tight wrap-anywhere">
          {typed.title || "Your course title"}
        </p>
        <p className="whitespace-pre-line wrap-anywhere text-[#5f4551]">
          {typed.description || "Your description shows here as you type."}
        </p>
        {cents !== null && <p className="text-lg font-bold">{priceLabel(cents)}</p>}
      </section>
    </div>
  );
}
