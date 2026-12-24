import type { Category, Course } from "@/lib/courses";
import { type Cover, CourseCover } from "./course-cover";

const covers: Record<Category, Cover> = {
  "Data science": "dots",
  Design: "tiles",
  Business: "arches",
  Finance: "stacks",
  Development: "chevrons",
  Marketing: "waves",
};

export function CourseCard({ course }: { course: Course }) {
  return (
    <article className="group flex h-full flex-col gap-3.5">
      <CourseCover cover={covers[course.category]} className="aspect-16/10 rounded-xl xl:aspect-2/1" />
      <div>
        <h3 className="text-[1.1875rem] leading-snug font-bold tracking-tight">{course.title}</h3>
        <p className="mt-1 text-muted">{course.instructor}</p>
      </div>
      <div className="mt-auto flex items-baseline justify-between gap-4">
        <p className="text-[0.9375rem] text-muted">
          {course.lectures} lectures, {course.duration}
        </p>
        <p className="text-lg font-bold">{course.price}</p>
      </div>
    </article>
  );
}
