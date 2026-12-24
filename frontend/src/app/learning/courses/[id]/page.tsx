import type { Metadata } from "next";
import Link from "next/link";
import { type Cover, CourseCover, coverFor } from "@/components/course-cover";
import { Icon } from "@/components/icons";
import { getCourse, type LearningCourse } from "@/lib/learning";
import { playerUrl } from "@/lib/video";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({
  params,
  searchParams,
}: PageProps<"/learning/courses/[id]">) {
  const course = await getCourse((await params).id);
  const { lecture: wanted } = await searchParams;
  const index = Math.max(0, course.lectures.findIndex((l) => l.id === wanted));
  const lecture = course.lectures[index];
  const next = course.lectures[index + 1];
  const href = (id: string) => `/learning/courses/${course.id}?lecture=${id}`;

  return (
    <div className="flex flex-1 flex-col bg-white">
      <div className="bg-plum text-white">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <Link href="/learning" className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:text-sun">
            <Icon name="back" />
            My learning
          </Link>
          <p className="font-semibold wrap-anywhere text-[#ffcb9e]">{course.title}</p>
          {lecture && (
            <div aria-hidden className="flex min-w-48 flex-1 gap-[3px]">
              {course.lectures.map((l, i) => (
                <span
                  key={l.id}
                  className={`h-3 min-w-0 flex-1 animate-grow rounded-[2px] transition-colors duration-300 ${i === index ? "bg-sun" : "bg-[#6a4058]"}`}
                  style={{ animationDelay: `${i * 12}ms` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      {!lecture ? (
        <div className="page flex flex-col gap-4">
          <h1 className="wrap-anywhere">{course.title}</h1>
          <p className="max-w-2xl whitespace-pre-line wrap-anywhere">{course.description}</p>
          <p className="rounded-xl bg-peach p-6">Your instructor hasn&apos;t added any lectures yet.</p>
        </div>
      ) : (
        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <Video key={lecture.id} lecture={lecture} cover={coverFor(course.id)} />
            <div className="flex flex-col gap-7 px-4 py-8 sm:px-8 lg:px-12">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <div className="min-w-0 flex-[1_1_20rem]">
                  <p className="font-medium text-muted">
                    Lecture {index + 1} of {course.lectures.length}
                  </p>
                  <h1 className="mt-1 wrap-anywhere">{lecture.title}</h1>
                </div>
                {next && (
                  <Link href={href(next.id)} className="btn btn-primary w-full sm:w-auto">
                    Next lecture
                  </Link>
                )}
              </div>
              {lecture.notes && (
                <section className="flex max-w-[68ch] flex-col gap-3 border-t border-line pt-7">
                  <h2 className="text-xl">Notes</h2>
                  <p className="text-[1.0625rem] leading-relaxed whitespace-pre-line wrap-anywhere">
                    {lecture.notes}
                  </p>
                </section>
              )}
              {!lecture.notes && !lecture.videoUrl && (
                <p className="rounded-xl bg-peach p-6">
                  Your instructor hasn&apos;t added anything to this lecture yet.
                </p>
              )}
              <section className="flex max-w-[68ch] flex-col gap-2 border-t border-line pt-7">
                <h2 className="text-xl">About this course</h2>
                <p className="font-semibold wrap-anywhere">{course.instructorName}</p>
                <p className="whitespace-pre-line wrap-anywhere text-[#5f4551]">{course.description}</p>
              </section>
            </div>
          </div>
          <nav aria-label="Lectures" className="border-line bg-mist py-5 max-lg:border-t lg:border-l">
            <h2 className="px-5 pb-3 text-lg">Lectures</h2>
            <ol>
              {course.lectures.map((l, i) => (
                <li key={l.id}>
                  <Link
                    href={href(l.id)}
                    aria-current={i === index ? "true" : undefined}
                    className="group flex min-h-15 items-center gap-3.5 px-5 py-2.5 leading-snug font-medium transition-colors -outline-offset-3 hover:bg-[#fdf1ee] aria-[current]:bg-[#fde4e4] aria-[current]:font-semibold"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[#c9b3b4] bg-white text-sm font-semibold text-[#5f4551] transition-colors group-aria-[current]:border-brand group-aria-[current]:bg-brand group-aria-[current]:text-white">
                      {i + 1}
                    </span>
                    <span className="min-w-0 wrap-anywhere">
                      {l.title}
                      <span className="block text-sm font-normal text-muted">
                        {l.videoUrl ? (l.notes ? "Video and notes" : "Video") : l.notes ? "Notes" : "Empty"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      )}
    </div>
  );
}

function Video({ lecture, cover }: { lecture: LearningCourse["lectures"][number]; cover: Cover }) {
  if (!lecture.videoUrl) return <CourseCover cover={cover} className="h-24 sm:h-32" />;

  const player = playerUrl(lecture.videoUrl);
  if (player) {
    return (
      <div className="bg-plum">
        <iframe
          src={player}
          title={lecture.title}
          allow="fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="mx-auto aspect-video max-h-[70vh] w-full"
        />
        <p className="px-4 py-2 text-[0.9375rem] text-white sm:px-6">
          Video not playing?{" "}
          <a href={lecture.videoUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
            Open it in a new tab
          </a>
        </p>
      </div>
    );
  }
  return (
    <div className="relative flex aspect-video max-h-[60vh] w-full items-center justify-center">
      <CourseCover cover={cover} className="absolute! inset-0" />
      <a href={lecture.videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary relative min-h-13 px-7 text-lg">
        Watch the video
      </a>
    </div>
  );
}
