import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getClasses } from "@/lib/learning";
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
  const classes = await getClasses();

  return (
    <>
      <div className="bg-marker">
        <h1 className="page text-4xl wrap-anywhere">Welcome, {user.fullName}</h1>
      </div>
      <section className="page flex flex-col gap-5">
        {classes.length === 0 && (
          <div className="flex flex-col items-start gap-4 rounded-lg bg-mist p-8">
            <div>
              <p className="text-lg font-bold">You haven&apos;t joined a class yet</p>
              <p>
                When an instructor invites you, open the link they send. Your
                class and its courses will show up here.
              </p>
            </div>
            <Link href="/#courses" className="btn btn-primary">
              See what&apos;s coming
            </Link>
          </div>
        )}
        {classes.map((classroom) => (
          <div key={classroom.id} className="flex flex-col gap-4 not-first:mt-6">
            <div>
              <h2 className="wrap-anywhere">{classroom.name}</h2>
              <p className="wrap-anywhere text-muted">{classroom.instructorName}</p>
            </div>
            {classroom.courses.length === 0 ? (
              <p className="rounded-lg bg-mist p-6">
                You&apos;re in. Your instructor hasn&apos;t added a course to this
                class yet.
              </p>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {classroom.courses.map((course) => (
                  <li key={course.id}>
                    <Link
                      href={`/learning/courses/${course.id}`}
                      className="flex h-full flex-col gap-3 rounded-lg border-2 border-line p-5 hover:border-brand"
                    >
                      <h3 className="text-lg leading-snug font-bold wrap-anywhere">{course.title}</h3>
                      <p className="line-clamp-3 wrap-anywhere text-muted">{course.description}</p>
                      <p className="mt-auto text-sm font-semibold text-brand">
                        {course.lectureCount === 1 ? "1 lecture" : `${course.lectureCount} lectures`}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
