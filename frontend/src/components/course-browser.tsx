"use client";

import { useState } from "react";
import { categories, type Category, type Course } from "@/lib/courses";
import { CourseCard } from "./course-card";

export function CourseBrowser({
  courses,
  sample,
}: {
  courses: Course[];
  sample?: boolean;
}) {
  const [category, setCategory] = useState<Category | "All">("All");

  return (
    <>
      <div
        role="group"
        aria-label="Filter by category"
        className="flex gap-3 overflow-x-auto rounded-lg bg-brand p-4 sm:p-6"
      >
        {(["All", ...categories] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
            className="btn shrink-0 grow bg-white text-ink hover:bg-mist aria-pressed:bg-marker"
          >
            {name}
          </button>
        ))}
      </div>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses
          .filter((course) => category === "All" || course.category === category)
          .map((course) => (
            <li key={course.title}>
              <CourseCard course={course} sample={sample} />
            </li>
          ))}
      </ul>
    </>
  );
}
