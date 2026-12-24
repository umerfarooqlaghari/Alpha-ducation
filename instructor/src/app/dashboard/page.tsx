import type { Metadata } from "next";
import Link from "next/link";
import { CourseCover, coverFor } from "@/components/course-cover";
import { Icon } from "@/components/icons";
import { ReviewBadge } from "@/components/review-badge";
import { getClasses } from "@/lib/classes";
import { getCourses } from "@/lib/courses";
import { priceLabel } from "@/lib/price";
import { requireInstructor } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

export default async function DashboardPage() {
  const user = await requireInstructor();
  const [courses, classes] = await Promise.all([getCourses(), getClasses()]);

  return (
    <>
      <h1 className="wrap-anywhere">Welcome, {user.fullName}</h1>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Your courses</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/courses/design" className="btn btn-secondary">
              Plan one with AI
            </Link>
            <Link href="/courses/new" className="btn btn-primary">
              <Icon name="plus" />
              New course
            </Link>
          </div>
        </div>
        {courses.length === 0 ? (
          <div className="grid overflow-hidden rounded-2xl bg-peach sm:grid-cols-[1fr_17rem]">
            <p className="max-w-lg p-8 text-lg">
              No courses yet. Start with a title and a description, then add
              lectures.
            </p>
            <CourseCover cover="chevrons" className="min-h-32" />
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/courses/${course.id}`}
                  className="group flex items-center gap-4 p-4 transition-colors -outline-offset-3 hover:bg-[#fdf6f4] sm:px-5"
                >
                  <CourseCover cover={coverFor(course.id)} className="h-16 w-20 shrink-0 rounded-lg" />
                  <span className="flex min-w-0 flex-1 flex-col gap-x-8 gap-y-1 sm:flex-row sm:items-center sm:justify-between">
                    <span className="min-w-0">
                      <span className="block text-[1.0625rem] leading-snug font-semibold wrap-anywhere">
                        {course.title}
                      </span>
                      <span className="line-clamp-1 text-[0.9375rem] wrap-anywhere text-muted max-sm:hidden">
                        {course.description}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-[#5f4551]">
                      <span>{priceLabel(course.priceCents)}</span>
                      <span>{count(course.lectureCount, "lecture")}</span>
                      <ReviewBadge review={course.review} isPublic={course.isPublic} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Your classes</h2>
          <Link href="/classes/new" className="btn btn-secondary">
            <Icon name="plus" />
            New class
          </Link>
        </div>
        {classes.length === 0 ? (
          <p className="rounded-xl border border-line bg-white p-8">
            No classes yet. A class is a group of students you invite. They get
            the courses you give the class.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {classes.map((classroom) => (
              <li key={classroom.id}>
                <Link
                  href={`/classes/${classroom.id}`}
                  className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors -outline-offset-3 hover:bg-[#fdf6f4] sm:px-5"
                >
                  <span className="text-[1.0625rem] font-semibold wrap-anywhere">{classroom.name}</span>
                  <span className="text-[0.9375rem] text-[#5f4551]">
                    {count(classroom.studentCount, "student")}, {count(classroom.courseCount, "course")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
