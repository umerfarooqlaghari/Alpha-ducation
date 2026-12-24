import type { Metadata } from "next";
import Link from "next/link";
import { getCourse } from "@/lib/learning";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({
  params,
}: PageProps<"/learning/courses/[id]">) {
  const course = await getCourse((await params).id);

  return (
    <>
      <div className="bg-marker">
        <div className="page flex flex-col items-start gap-4">
          <Link href="/learning" className="font-semibold underline underline-offset-2">
            My learning
          </Link>
          <h1 className="text-4xl wrap-anywhere">{course.title}</h1>
          <p className="font-semibold wrap-anywhere">{course.instructorName}</p>
          <p className="max-w-2xl whitespace-pre-line wrap-anywhere">{course.description}</p>
        </div>
      </div>
      <section className="page flex flex-col gap-5">
        <h2>Lectures</h2>
        {course.lectures.length === 0 && (
          <p className="text-muted">Your instructor hasn&apos;t added any lectures yet.</p>
        )}
        <ol className="flex flex-col gap-5">
          {course.lectures.map((lecture, index) => (
            <li key={lecture.id} className="card flex flex-col items-start gap-4">
              <h3 className="text-lg font-bold wrap-anywhere">
                {index + 1}. {lecture.title}
              </h3>
              {lecture.videoUrl && (
                <a href={lecture.videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Watch the video
                </a>
              )}
              {lecture.notes && (
                <p className="max-w-2xl whitespace-pre-line wrap-anywhere">{lecture.notes}</p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
