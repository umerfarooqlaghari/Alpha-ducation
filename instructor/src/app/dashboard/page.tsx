import type { Metadata } from "next";
import Link from "next/link";
import { getCourses } from "@/lib/courses";
import { requireInstructor } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireInstructor();
  const courses = await getCourses();

  return (
    <>
      <div className="bg-marker">
        <h1 className="page text-4xl wrap-anywhere">Welcome, {user.fullName}</h1>
      </div>
      <section className="page flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Your courses</h2>
          <Link href="/courses/new" className="btn btn-primary">
            New course
          </Link>
        </div>
        {courses.length === 0 ? (
          <p className="rounded-lg bg-mist p-8">
            No courses yet. Start with a title and a description, then add lectures.
          </p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/courses/${course.id}`}
                  className="flex h-full flex-col gap-3 rounded-lg border-2 border-line p-5 hover:border-brand"
                >
                  <h3 className="text-lg leading-snug font-bold wrap-anywhere">{course.title}</h3>
                  <p className="line-clamp-3 text-muted wrap-anywhere">{course.description}</p>
                  <p className="mt-auto text-sm font-semibold text-brand">
                    {course.lectureCount === 1 ? "1 lecture" : `${course.lectureCount} lectures`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
