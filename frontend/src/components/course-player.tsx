import Link from "next/link";
import { type Cover, CourseCover } from "@/components/course-cover";
import { Icon } from "@/components/icons";
import { LessonVideo } from "@/components/lesson-video";
import { playerUrl } from "@/lib/video";

type Lecture = { id: string; title: string; hasNotes: boolean; hasVideo: boolean };

/** The course screen: the open lecture, and the list of all lectures beside it. */
export function CoursePlayer({
  course,
  path,
  back,
  cover,
  index,
  videoUrl,
  hosted,
  notes,
  tools,
  children,
}: {
  course: { title: string; description: string; lectures: Lecture[] };
  /** The course's own address. The open lecture goes in its `lecture` parameter. */
  path: string;
  back: { href: string; label: string };
  cover: Cover;
  index: number;
  videoUrl: string | null;
  /** Set for a video on Edlumio itself. `url` is null while it's being prepared. */
  hosted?: { url: string | null };
  notes: React.ReactNode;
  /** What helps the student with this lecture, such as their notes and a quiz. */
  tools?: React.ReactNode;
  /** Who the course is by, shown under its lectures. */
  children: React.ReactNode;
}) {
  const lecture = course.lectures[index];
  const next = course.lectures[index + 1];
  const href = (id: string) => `${path}?lecture=${id}`;

  return (
    <div className="flex flex-1 flex-col bg-white">
      <div className="bg-plum text-white">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <Link href={back.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:text-sun">
            <Icon name="back" />
            {back.label}
          </Link>
          <p className="font-semibold wrap-anywhere text-[#ffcb9e]">{course.title}</p>
          {/* Too many lectures would leave no width for each piece. */}
          {lecture && course.lectures.length <= 40 && (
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
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <Video key={lecture.id} title={lecture.title} videoUrl={videoUrl} hosted={hosted} cover={cover} />
            <div className="flex flex-col gap-7 px-4 py-8 sm:px-8 lg:px-12">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <div className="min-w-0 flex-[1_1_20rem]">
                  <p className="font-medium text-muted">
                    Lecture {index + 1} of {course.lectures.length}
                  </p>
                  <h1 className="mt-1 wrap-anywhere">{lecture.title}</h1>
                </div>
                {next && (
                  // Loaded ahead, so that the next lecture opens at once.
                  <Link href={href(next.id)} prefetch className="btn btn-primary w-full sm:w-auto">
                    Next lecture
                  </Link>
                )}
              </div>
              {notes}
              {tools}
              {!lecture.hasNotes && !lecture.hasVideo && (
                <p className="rounded-xl bg-peach p-6">
                  Your instructor hasn&apos;t added anything to this lecture yet.
                </p>
              )}
              <section className="flex max-w-[68ch] flex-col gap-2 border-t border-line pt-7">
                <h2 className="text-xl">About this course</h2>
                <p className="whitespace-pre-line wrap-anywhere text-[#5f4551]">{course.description}</p>
                {children}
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
                    prefetch={false}
                    aria-current={i === index ? "true" : undefined}
                    className="group flex min-h-15 items-center gap-3.5 px-5 py-2.5 leading-snug font-medium transition-colors -outline-offset-3 hover:bg-[#fdf1ee] aria-[current]:bg-[#fde4e4] aria-[current]:font-semibold"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[#c9b3b4] bg-white text-sm font-semibold text-[#5f4551] transition-colors group-aria-[current]:border-brand group-aria-[current]:bg-brand group-aria-[current]:text-white">
                      {i + 1}
                    </span>
                    <span className="min-w-0 wrap-anywhere">
                      {l.title}
                      <span className="block text-sm font-normal text-muted">
                        {l.hasVideo ? (l.hasNotes ? "Video and notes" : "Video") : l.hasNotes ? "Notes" : "Empty"}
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

function Video({
  title,
  videoUrl,
  hosted,
  cover,
}: {
  title: string;
  videoUrl: string | null;
  hosted?: { url: string | null };
  cover: Cover;
}) {
  if (hosted) {
    return (
      <div className="bg-plum">
        {hosted.url ? (
          <LessonVideo src={hosted.url} title={title} />
        ) : (
          <p className="px-4 py-16 text-center text-lg text-white">
            This video is still being prepared. Reload the page in a few minutes.
          </p>
        )}
      </div>
    );
  }
  if (!videoUrl) return <CourseCover cover={cover} className="h-24 sm:h-32" />;

  const player = playerUrl(videoUrl);
  if (player) {
    return (
      <div className="bg-plum">
        <LessonVideo src={player} title={title} />
        <p className="px-4 py-2 text-[0.9375rem] text-white sm:px-6">
          Video not playing?{" "}
          <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
            Open it in a new tab
          </a>
        </p>
      </div>
    );
  }
  return (
    <div className="relative flex aspect-video max-h-[60vh] w-full items-center justify-center">
      <CourseCover cover={cover} className="absolute! inset-0" />
      <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary relative min-h-13 px-7 text-lg">
        Watch the video
      </a>
    </div>
  );
}
