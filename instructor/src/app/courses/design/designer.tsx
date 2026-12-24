"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Field } from "@/components/field";
import { FormError } from "@/components/form-error";
import { Icon } from "@/components/icons";
import { TextArea } from "@/components/text-area";
import { categories } from "@/lib/categories";
import { parsePrice, shareLabel } from "@/lib/price";
import { INSTRUCTOR_SHARE } from "@/lib/terms";
import { createFromPlan, makePlan, type Plan, type PlannedLecture } from "./actions";

/** Asks what the course is about, shows the AI's plan to change, and makes a draft course from it. */
export function Designer() {
  const [plan, setPlan] = useState<Plan>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (plan) heading.current?.focus();
    // Only when a plan first appears, not at each change to it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(plan)]);

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      <form
        className={`flex flex-col gap-5 ${plan ? "hidden" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          start(async () => {
            const { error, ...made } = await makePlan({
              topic: String(form.get("topic")),
              audience: String(form.get("audience")),
              lectureCount: Number(form.get("lectureCount")),
              wishes: String(form.get("wishes")),
            });
            setError(error);
            if (!error) setPlan(made as Plan);
          });
        }}
      >
        <p className="text-[#5f4551]">
          Tell us what you want to teach. You get a plan to change as you like, and then help with each lecture&apos;s text,
          video script and slides. This is for paid courses.
        </p>
        <FormError message={plan ? undefined : error} />
        <Field name="topic" label="What do you want to teach?" hint="For example: bookkeeping for a small shop, in Excel." maxLength={300} required />
        <Field name="audience" label="Who is it for?" hint="What they do, and what they already know." maxLength={300} required />
        <Field name="lectureCount" label="Number of lectures" type="number" min={3} max={20} defaultValue={8} required className="input max-w-28" />
        <TextArea name="wishes" label="Anything else? (optional)" hint="Your own method, examples from your work, or what to leave out." rows={3} maxLength={1000} />
        <div className="flex flex-wrap items-center gap-4">
          <button disabled={pending} className="btn btn-primary">
            {pending ? "Planning your course…" : "Make a plan"}
          </button>
          <p role="status" className="text-muted">
            {pending && "This takes about 20 seconds."}
          </p>
        </div>
      </form>
      {plan && (
        <>
          <PlanForm plan={plan} onChange={setPlan} heading={heading} />
          <button type="button" onClick={() => setPlan(undefined)} className="btn btn-secondary self-start">
            Start again
          </button>
        </>
      )}
    </div>
  );
}

function PlanForm({
  plan,
  onChange,
  heading,
}: {
  plan: Plan;
  onChange: (plan: Plan) => void;
  heading: React.Ref<HTMLHeadingElement>;
}) {
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const cents = parsePrice(price);

  const change = (index: number, lecture: Partial<PlannedLecture>) =>
    onChange({ ...plan, lectures: plan.lectures.map((l, i) => (i === index ? { ...l, ...lecture } : l)) });

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!cents) {
          setError("Set a price from $5 to $500. The AI helps with paid courses.");
          return;
        }
        start(async () => setError((await createFromPlan({ ...plan, priceCents: cents })).error));
      }}
    >
      <h2 ref={heading} tabIndex={-1} className="outline-none">
        Your plan
      </h2>
      <p className="text-[#5f4551]">AI wrote this, so change whatever isn&apos;t right. Nothing is saved until you create the course.</p>
      <Field name="title" label="Title" maxLength={150} required value={plan.title} onChange={(event) => onChange({ ...plan, title: event.target.value })} />
      <TextArea name="description" label="Description" rows={4} maxLength={2000} required value={plan.description} onChange={(event) => onChange({ ...plan, description: event.target.value })} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="category" className="font-semibold">
            Category
          </label>
          <select id="category" className="input" value={plan.category} onChange={(event) => onChange({ ...plan, category: event.target.value })}>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <Field
          name="price"
          label="Price in US dollars"
          hint={cents ? `You get about ${shareLabel(cents)} of each sale (${INSTRUCTOR_SHARE}%), before card fees and tax.` : "From $5 to $500."}
          inputMode="decimal"
          autoComplete="off"
          required
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
      </div>
      <h3 className="mt-3 text-lg font-bold">Lectures</h3>
      <ol className="flex flex-col gap-4">
        {plan.lectures.map((lecture, i) => (
          <li key={i} className="card flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <Field name={`lecture-${i}`} label={`Lecture ${i + 1}`} maxLength={150} required value={lecture.title} onChange={(event) => change(i, { title: event.target.value })} />
              </div>
              <button
                type="button"
                aria-label={`Remove lecture ${i + 1}`}
                disabled={plan.lectures.length === 1}
                onClick={() => onChange({ ...plan, lectures: plan.lectures.filter((_, n) => n !== i) })}
                className="btn size-11 shrink-0 px-0 hover:bg-blush"
              >
                <Icon name="close" />
              </button>
            </div>
            <TextArea name={`goal-${i}`} label="After it, students can" rows={2} maxLength={500} required value={lecture.goal} onChange={(event) => change(i, { goal: event.target.value })} />
          </li>
        ))}
      </ol>
      {plan.lectures.length < 20 && (
        <button type="button" onClick={() => onChange({ ...plan, lectures: [...plan.lectures, { title: "", goal: "" }] })} className="btn btn-secondary self-start">
          <Icon name="plus" />
          Add a lecture
        </button>
      )}
      <FormError message={error} />
      <button disabled={pending} className="btn btn-primary min-h-12 self-start px-7">
        {pending ? "Creating…" : "Create the course"}
      </button>
    </form>
  );
}
