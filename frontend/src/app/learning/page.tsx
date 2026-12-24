import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CourseCover, coverFor } from "@/components/course-cover";
import { Icon } from "@/components/icons";
import { getBought, getClasses } from "@/lib/learning";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "My learning" };

export default function LearningPage() {
  return (
    <Suspense fallback={<p className="page text-muted">Loading your account…</p>}>
      <Learning />
    </Suspense>
  );
}

async function Learning() {
  const user = await getUser();
  if (!user) redirect("/login");
  const [classes, bought] = await Promise.all([getClasses(), getBought()]);

  return (
    <div className="page flex flex-col gap-10 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="wrap-anywhere">Welcome, {user.fullName}</h1>
        <Link href="/notes" className="btn btn-secondary">
          <Icon name="note" />
          My notes
        </Link>
      </div>
      {bought.length > 0 && (
        <section className="flex flex-col gap-5">
          <h2>Courses you bought</h2>
          <CourseGrid courses={bought} />
        </section>
      )}
      {classes.length === 0 && bought.length === 0 && (
        <section className="grid overflow-hidden rounded-2xl bg-plum text-white md:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col items-start gap-4 px-6 py-10 sm:px-10 sm:py-12">
            <h2 className="text-3xl sm:text-4xl">You haven&apos;t joined a class yet</h2>
            <p className="max-w-md text-lg text-[#f3d9dc]">
              When an instructor invites you, open the link they send. Your
              class and its courses will show up here. Until then, our open
              courses are free to read.
            </p>
            <Link href="/#courses" className="btn btn-sun mt-2">
              See the open courses
            </Link>
          </div>
          <CourseCover cover="tiles" className="min-h-48" />
        </section>
      )}
      {classes.map((classroom) => (
        <section key={classroom.id} className="flex flex-col gap-5">
          <div>
            <h2 className="wrap-anywhere">{classroom.name}</h2>
            <p className="wrap-anywhere text-muted">{classroom.instructorName}</p>
          </div>
          {classroom.courses.length === 0 ? (
            <p className="rounded-xl bg-peach p-6">
              You&apos;re in. Your instructor hasn&apos;t added a course to this
              class yet.
            </p>
          ) : (
            <CourseGrid courses={classroom.courses} />
          )}
        </section>
      ))}
    </div>
  );
}

function CourseGrid({ courses }: { courses: { id: string; title: string; description: string; lectureCount: number }[] }) {
  return (
    <ul className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course, index) => (
        <li
          key={course.id}
          className="group relative flex animate-settle flex-col gap-3.5"
          style={{ animationDelay: `${index * 45}ms` }}
        >
          <CourseCover cover={coverFor(course.id)} className="aspect-16/10 rounded-xl xl:aspect-2/1" />
          <div>
            <h3 className="text-[1.1875rem] leading-snug font-bold tracking-tight wrap-anywhere">
              <Link
                href={`/learning/courses/${course.id}`}
                className="transition-colors group-hover:text-brand after:absolute after:inset-0 after:rounded-xl"
              >
                {course.title}
              </Link>
            </h3>
            <p className="mt-1 line-clamp-2 wrap-anywhere text-muted">{course.description}</p>
          </div>
          <p className="mt-auto text-[0.9375rem] font-semibold">
            {course.lectureCount === 1 ? "1 lecture" : `${course.lectureCount} lectures`}
          </p>
        </li>
      ))}
    </ul>
  );
}
