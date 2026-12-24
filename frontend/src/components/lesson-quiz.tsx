"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { answerQuiz, makeQuiz, type Quiz, type QuizResult } from "@/app/learning/quiz-actions";
import { FormError } from "./form-error";

/** Makes a quiz from the open lecture when the student asks for one. */
export function LessonQuiz({ courseId, lectureId }: { courseId: string; lectureId: string }) {
  const [quiz, setQuiz] = useState<Quiz>();
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [result, setResult] = useState<QuizResult>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  // Takes keyboard and screen reader users to what just appeared.
  useEffect(() => {
    if (quiz) heading.current?.focus();
  }, [quiz, result]);

  const make = () =>
    start(async () => {
      const { data, error } = await makeQuiz(courseId, lectureId);
      setError(error);
      if (!data) return;
      setQuiz(data);
      setAnswers([]);
      setResult(undefined);
    });

  if (!quiz) {
    return (
      <section className="flex max-w-[68ch] flex-col items-start gap-3 rounded-xl bg-peach p-6">
        <h2 className="text-xl">Did it stick?</h2>
        <p>Get five questions about this lecture, with an explanation for each answer.</p>
        <FormError message={error} />
        <button type="button" onClick={make} disabled={pending} className="btn btn-primary">
          {pending ? "Writing your questions…" : "Quiz me"}
        </button>
        <p role="status" className="text-[0.9375rem] text-muted">
          {pending ? "This takes about 20 seconds." : "AI writes the questions, so check anything that looks wrong."}
        </p>
      </section>
    );
  }

  const count = quiz.questions.length;
  return (
    <section className="flex max-w-[68ch] flex-col gap-6 rounded-xl border border-line p-5 sm:p-6">
      <h2 ref={heading} tabIndex={-1} className="text-xl outline-none">
        {result ? `You got ${result.score} of ${count} right` : "Quiz"}
      </h2>
      <form
        className="flex flex-col gap-7"
        onSubmit={(event) => {
          event.preventDefault();
          start(async () => {
            const { data, error } = await answerQuiz(quiz.id, answers as number[]);
            setError(error);
            setResult(data);
          });
        }}
      >
        {quiz.questions.map(({ question, options }, q) => (
          <fieldset key={q} disabled={Boolean(result)} className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold wrap-anywhere">
              {q + 1}. {question}
            </legend>
            {options.map((option, o) => {
              const right = result?.results[q].answer === o;
              const wrong = result && answers[q] === o && !right;
              return (
                <label
                  key={o}
                  className={`flex min-h-11 items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                    right
                      ? "border-[#2f7a4b] bg-[#e7f5ec]"
                      : wrong
                        ? "border-danger bg-danger/5"
                        : "border-line has-checked:border-brand has-checked:bg-blush"
                  } ${result ? "" : "cursor-pointer hover:border-[#a98b90]"}`}
                >
                  <input
                    type="radio"
                    name={`${quiz.id}-${q}`}
                    required
                    checked={answers[q] === o}
                    onChange={() => setAnswers(Object.assign([...answers], { [q]: o }))}
                    className="mt-1 size-4 shrink-0 accent-brand"
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {option}
                    {(right || wrong) && (
                      <span className={`block text-[0.9375rem] font-semibold ${right ? "text-[#23623a]" : "text-danger"}`}>
                        {right ? "Right answer" : "Your answer"}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
            {result && <p className="mt-1 wrap-anywhere text-[#5f4551]">{result.results[q].explanation}</p>}
          </fieldset>
        ))}
        <FormError message={error} />
        {!result && (
          <button disabled={pending} className="btn btn-primary self-start">
            {pending ? "Checking…" : "Check my answers"}
          </button>
        )}
      </form>
      {result && (
        <button type="button" onClick={make} disabled={pending} className="btn btn-secondary self-start">
          {pending ? "Writing new questions…" : "Give me new questions"}
        </button>
      )}
    </section>
  );
}
