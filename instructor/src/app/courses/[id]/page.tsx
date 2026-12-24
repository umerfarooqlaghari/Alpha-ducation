import type { Metadata } from "next";
import Link from "next/link";
import { getCourse } from "@/lib/courses";
import { moveLectureUp } from "../actions";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: PageProps<"/courses/[id]">) {
  const course = await getCourse((await params).id);

  return (
    <>
      <div className="bg-marker">
        <div className="page flex flex-col items-start gap-4">
          <Link href="/dashboard" className="font-semibold underline underline-offset-2">
            Your courses
          </Link>
          <h1 className="text-4xl wrap-anywhere">{course.title}</h1>
          <p className="max-w-2xl whitespace-pre-line wrap-anywhere">{course.description}</p>
          <Link href={`/courses/${course.id}/edit`} className="btn bg-ink text-white hover:bg-brand-dark">
            Edit course
          </Link>
        </div>
      </div>
      <section className="page flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2>Lectures</h2>
          <Link href={`/courses/${course.id}/lectures/new`} className="btn btn-primary">
            Add a lecture
          </Link>
        </div>
        {course.lectures.length === 0 ? (
          <p className="rounded-lg bg-mist p-8">
            No lectures yet. Each lecture can have a video link, notes, or both.
          </p>
        ) : (
          <ol className="divide-y divide-line rounded-lg border border-line">
            {course.lectures.map((lecture, index) => (
              <li key={lecture.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                <span className="w-6 font-extrabold text-brand">{index + 1}</span>
                <Link
                  href={`/courses/${course.id}/lectures/${lecture.id}`}
                  className="min-w-0 flex-1 font-semibold wrap-anywhere hover:underline"
                >
                  {lecture.title}
                </Link>
                {lecture.videoUrl && (
                  <span className="rounded-sm bg-mist px-2.5 py-1 text-sm font-semibold text-brand-dark">
                    Video
                  </span>
                )}
                {index > 0 && (
                  <form action={moveLectureUp.bind(null, course.id, lecture.id)}>
                    <button aria-label={`Move “${lecture.title}” up`} className="btn btn-secondary px-3">
                      Move up
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
