import type { Course } from "@/lib/courses";
import { CourseArt } from "./course-art";

/** `sample` marks a card that is not a real course. */
export function CourseCard({
  course,
  sample,
}: {
  course: Course;
  sample?: boolean;
}) {
  return (
    <article className="relative flex h-full flex-col gap-4 rounded-lg border-2 border-line bg-white p-3">
      {sample && (
        <p className="absolute top-5 left-5 rounded-sm bg-white px-2 py-0.5 text-sm font-bold">
          Sample
        </p>
      )}
      <CourseArt category={course.category} />
      <div className="flex items-center justify-between gap-3 px-1 text-sm">
        <p className="text-muted">{course.instructor}</p>
        <p className="rounded-sm bg-mist px-2.5 py-1 font-semibold text-brand-dark">
          {course.category}
        </p>
      </div>
      <h3 className="px-1 text-lg leading-snug font-bold">{course.title}</h3>
      <p className="mt-auto flex justify-between gap-3 px-1 text-sm text-muted">
        <span>{course.duration}</span>
        <span>{course.lectures} lectures</span>
      </p>
      <div className="flex items-center justify-between gap-3 rounded-md bg-brand px-4 py-2.5 text-white">
        <p className="text-lg font-extrabold">{course.price}</p>
        <p className="flex items-center gap-1.5 text-sm">
          <svg aria-hidden viewBox="0 0 20 20" className="size-4 text-marker">
            <path
              d="m10 1.800 2.500 5.300 5.700.8-4.100 4 1 5.800L10 14.900l-5.100 2.800 1-5.800-4.100-4 5.700-.8z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.600"
              strokeLinejoin="round"
            />
          </svg>
          No ratings yet
        </p>
      </div>
    </article>
  );
}
