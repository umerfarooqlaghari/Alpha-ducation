"use client";

import Link from "next/link";
import { startTransition, useLayoutEffect, useOptimistic, useRef } from "react";
import { Icon } from "@/components/icons";
import type { Lecture } from "@/lib/courses";
import { moveLectureUp } from "./actions";

/** Swaps the lecture with the one before it, like the API does. */
function moveUp(lectures: Lecture[], id: string) {
  const index = lectures.findIndex((l) => l.id === id);
  if (index < 1) return lectures;
  return lectures.with(index - 1, lectures[index]).with(index, lectures[index - 1]);
}

export function LectureList({
  courseId,
  lectures: saved,
  currentId,
}: {
  courseId: string;
  lectures: Lecture[];
  currentId?: string;
}) {
  // Shows the new order at once, while the API saves it.
  const [lectures, showMove] = useOptimistic(saved, moveUp);
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<string, number>());
  const focusAfterMove = useRef<{ id: string; button: "up" | "down" } | null>(null);

  // Slides each row from where it was to where it is now.
  useLayoutEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rows = Array.from(list.current!.children) as HTMLElement[];
    for (const row of rows) {
      const id = row.dataset.id!;
      const before = tops.current.get(id);
      tops.current.set(id, row.offsetTop);
      if (before !== undefined && before !== row.offsetTop && !calm) {
        row.animate(
          [{ transform: `translateY(${before - row.offsetTop}px)` }, { transform: "none" }],
          { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      }
    }

    // The browser drops focus from a row that moves, so keyboard users would lose their place.
    const target = focusAfterMove.current;
    if (target) {
      focusAfterMove.current = null;
      const buttons = rows.find((row) => row.dataset.id === target.id)!.querySelectorAll("button");
      const [up, down] = buttons;
      const wanted = target.button === "up" ? up : down;
      (wanted.disabled ? (wanted === up ? down : up) : wanted).focus();
    }
  }, [lectures]);

  function move(index: number, button: "up" | "down") {
    // Moving a lecture down is the same as moving the next one up.
    const moved = lectures[button === "up" ? index : index + 1].id;
    focusAfterMove.current = { id: lectures[index].id, button };
    startTransition(async () => {
      showMove(moved);
      await moveLectureUp(courseId, moved);
    });
  }

  return (
    <ol ref={list} className="relative overflow-hidden rounded-xl border border-line bg-white">
      {lectures.map((lecture, index) => {
        const content = lecture.videoUrl || lecture.isHosted
          ? lecture.notes
            ? "Video and notes"
            : "Video"
          : lecture.notes
            ? "Notes only"
            : null;
        return (
          <li
            key={lecture.id}
            data-id={lecture.id}
            className={`flex items-center border-line pr-1.5 transition-colors not-last:border-b ${
              lecture.id === currentId ? "bg-[#fde9e9]" : "bg-white hover:bg-[#fdf6f4]"
            }`}
          >
            <Link
              href={`/courses/${courseId}/lectures/${lecture.id}`}
              scroll={false}
              aria-current={lecture.id === currentId ? "true" : undefined}
              className="flex min-h-17 min-w-0 flex-1 items-center gap-3.5 py-2.5 pr-2 pl-4 leading-snug -outline-offset-3 sm:pl-5"
            >
              <span className="w-6 shrink-0 font-bold text-brand tabular-nums">{index + 1}</span>
              <span className="min-w-0">
                <span className="line-clamp-2 font-semibold wrap-anywhere">{lecture.title}</span>
                <span className={`block text-sm ${content ? "text-muted" : "text-[#a3401b]"}`}>
                  {content ?? "Needs a video or notes"}
                </span>
              </span>
            </Link>
            <MoveButton
              label={`Move “${lecture.title}” up`}
              icon="up"
              disabled={index === 0}
              onClick={() => move(index, "up")}
            />
            <MoveButton
              label={`Move “${lecture.title}” down`}
              icon="down"
              disabled={index === lectures.length - 1}
              onClick={() => move(index, "down")}
            />
          </li>
        );
      })}
    </ol>
  );
}

function MoveButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: "up" | "down";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="btn size-11 shrink-0 px-0 text-[#5f4551] enabled:hover:bg-blush disabled:opacity-30"
    >
      <Icon name={icon} />
    </button>
  );
}
