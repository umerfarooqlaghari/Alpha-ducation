"use client";

import { useState, useTransition } from "react";
import { FormError } from "@/components/form-error";
import { Icon } from "@/components/icons";
import type { Slide } from "@/lib/courses";
import { draftScript, saveScript } from "../../../../actions";
import { Recorder } from "./recorder";

/** The script and slides on one side, the recorder on the other. */
export function Studio({
  courseId,
  lectureId,
  script: savedScript,
  slides: savedSlides,
}: {
  courseId: string;
  lectureId: string;
  script: string;
  slides: Slide[];
}) {
  const [script, setScript] = useState(savedScript);
  const [slides, setSlides] = useState(savedSlides);
  const [status, setStatus] = useState<{ error?: string; saved?: boolean }>({});
  const [writing, startWriting] = useTransition();
  const [saving, startSaving] = useTransition();

  const changeSlide = (index: number, slide: Partial<Slide>) => {
    setSlides(slides.map((s, i) => (i === index ? { ...s, ...slide } : s)));
    setStatus({});
  };
  const save = (nextScript: string, nextSlides: Slide[]) =>
    startSaving(async () => {
      const { error } = await saveScript(courseId, lectureId, nextScript, clean(nextSlides));
      setStatus({ error, saved: !error });
    });

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <section className="flex min-w-0 flex-col gap-5 xl:order-last">
        <Recorder courseId={courseId} lectureId={lectureId} slides={clean(slides)} script={script} />
      </section>
      <section className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>Script and slides</h2>
          <button
            type="button"
            disabled={writing}
            onClick={() => {
              if ((script.trim() || slides.length) && !confirm("Replace your script and slides with new ones from AI?")) return;
              startWriting(async () => {
                const { script: text, slides: made, error } = await draftScript(courseId, lectureId, "");
                setStatus({ error });
                if (!text || !made) return;
                setScript(text);
                setSlides(made);
                save(text, made);
              });
            }}
            className="btn btn-secondary"
          >
            {writing ? "Writing…" : "Write them with AI"}
          </button>
        </div>
        <p role="status" className="text-[#5f4551]">
          {writing
            ? "This takes about 20 seconds."
            : "Only you see the script. It scrolls beside the recording while you talk. Change it until it sounds like you."}
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="script" className="font-semibold">
            Script
          </label>
          <textarea
            id="script"
            rows={12}
            maxLength={20000}
            value={script}
            onChange={(event) => {
              setScript(event.target.value);
              setStatus({});
            }}
            className="input h-auto py-2.5 leading-normal"
          />
          <p className="text-[0.9375rem] text-muted">{minutes(script)}</p>
        </div>
        <ol className="flex flex-col gap-3">
          {slides.map((slide, i) => (
            <li key={i} className="card flex flex-col gap-3 p-4">
              <div className="flex items-end gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <label htmlFor={`slide-${i}`} className="font-semibold">
                    Slide {i + 1}
                  </label>
                  <input id={`slide-${i}`} maxLength={150} value={slide.title} onChange={(event) => changeSlide(i, { title: event.target.value })} className="input" />
                </div>
                <button
                  type="button"
                  aria-label={`Remove slide ${i + 1}`}
                  onClick={() => setSlides(slides.filter((_, n) => n !== i))}
                  className="btn size-11 shrink-0 px-0 hover:bg-blush"
                >
                  <Icon name="close" />
                </button>
              </div>
              <textarea
                aria-label={`Points on slide ${i + 1}, one on each line`}
                placeholder="One point on each line"
                rows={Math.max(2, slide.points.length)}
                maxLength={1200}
                value={slide.points.join("\n")}
                onChange={(event) => changeSlide(i, { points: event.target.value.split("\n") })}
                className="input h-auto py-2.5 leading-normal"
              />
            </li>
          ))}
        </ol>
        {slides.length < 15 && (
          <button type="button" onClick={() => setSlides([...slides, { title: "", points: [] }])} className="btn btn-secondary self-start">
            <Icon name="plus" />
            Add a slide
          </button>
        )}
        <FormError message={status.error} />
        <div className="flex items-center gap-4">
          <button type="button" disabled={saving} onClick={() => save(script, slides)} className="btn btn-primary">
            {saving ? "Saving…" : "Save script and slides"}
          </button>
          <p role="status" className="font-semibold text-[#5f4551]">
            {status.saved && !saving && "Saved"}
          </p>
        </div>
      </section>
    </div>
  );
}

/** Without the empty lines and slides that are left while typing. */
const clean = (slides: Slide[]) =>
  slides
    .map(({ title, points }) => ({ title: title.trim(), points: points.map((p) => p.trim().slice(0, 300)).filter(Boolean).slice(0, 8) }))
    .filter(({ title }) => title);

/** People say about 130 words in a minute. */
function minutes(script: string) {
  const words = script.split(/\s+/).filter(Boolean).length;
  return words === 0 ? "Without a script you can still record." : `${words} words, about ${Math.max(1, Math.round(words / 130))} min to say.`;
}
