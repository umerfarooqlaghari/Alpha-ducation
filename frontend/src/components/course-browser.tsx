"use client";

import { useState } from "react";
import { categories, type Category, type CourseSummary } from "@/lib/courses";
import { CourseCard } from "./course-card";

export function CourseBrowser({ courses }: { courses: CourseSummary[] }) {
  const [category, setCategory] = useState<Category | "All">("All");

  return (
    <>
      <div
        role="group"
        aria-label="Filter by category"
        className="-m-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]"
      >
        {(["All", ...categories] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
            className="min-h-11 shrink-0 cursor-pointer rounded-full border border-[#d9c8c6] bg-white px-4 font-semibold transition-colors duration-200 hover:border-brand aria-pressed:border-plum aria-pressed:bg-plum aria-pressed:text-white"
          >
            {name}
          </button>
        ))}
      </div>
      <ul className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {courses
          .filter((course) => category === "All" || course.category === category)
          .map((course, index) => (
            // The category in the key makes the cards settle in again after each filter.
            <li
              key={`${category} ${course.id}`}
              className="animate-settle"
              style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
            >
              <CourseCard course={course} />
            </li>
          ))}
      </ul>
    </>
  );
}
