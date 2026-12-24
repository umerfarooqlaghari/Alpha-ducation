import Link from "next/link";
import { type Category, type CourseSummary, priceLabel } from "@/lib/courses";
import { type Cover, CourseCover } from "./course-cover";

export const categoryCovers: Record<Category, Cover> = {
  "Data science": "dots",
  Design: "tiles",
  Business: "arches",
  Finance: "stacks",
  Development: "chevrons",
  Marketing: "waves",
};

export function CourseCard({ course }: { course: CourseSummary }) {
  return (
    <article className="group relative flex h-full flex-col gap-3.5">
      <CourseCover cover={categoryCovers[course.category]} className="aspect-16/10 rounded-xl xl:aspect-2/1" />
      <div>
        <h3 className="text-[1.1875rem] leading-snug font-bold tracking-tight">
          <Link
            href={`/courses/${course.id}`}
            prefetch={false}
            className="transition-colors group-hover:text-brand after:absolute after:inset-0 after:rounded-xl"
          >
            {course.title}
          </Link>
        </h3>
        <p className="mt-1 text-muted">{course.provider}</p>
        <p className="mt-2 line-clamp-2 text-[0.9375rem]">{course.description}</p>
      </div>
      <div className="mt-auto flex items-baseline justify-between gap-4">
        <p className="text-[0.9375rem] text-muted">
          {course.lectureCount === 1 ? "1 lecture" : `${course.lectureCount} lectures`}
        </p>
        <p className="text-lg font-bold">{priceLabel(course.priceCents)}</p>
      </div>
    </article>
  );
}
