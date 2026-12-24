import type { Metadata } from "next";
import { coverFor } from "@/components/course-cover";
import { CoursePlayer } from "@/components/course-player";
import { getCourse } from "@/lib/learning";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({
  params,
  searchParams,
}: PageProps<"/learning/courses/[id]">) {
  const course = await getCourse((await params).id);
  const { lecture: wanted } = await searchParams;
  const index = Math.max(0, course.lectures.findIndex((l) => l.id === wanted));
  const lecture = course.lectures[index];

  return (
    <CoursePlayer
      course={{
        ...course,
        lectures: course.lectures.map(({ id, title, notes, videoUrl }) => ({
          id,
          title,
          hasNotes: Boolean(notes),
          hasVideo: Boolean(videoUrl),
        })),
      }}
      path={`/learning/courses/${course.id}`}
      back={{ href: "/learning", label: "My learning" }}
      cover={coverFor(course.id)}
      index={index}
      videoUrl={lecture?.videoUrl ?? null}
      notes={
        lecture?.notes && (
          <section className="flex max-w-[68ch] flex-col gap-3 border-t border-line pt-7">
            <h2 className="text-xl">Notes</h2>
            <p className="text-[1.0625rem] leading-relaxed whitespace-pre-line wrap-anywhere">{lecture.notes}</p>
          </section>
        )
      }
    >
      <p className="font-semibold wrap-anywhere">{course.instructorName}</p>
    </CoursePlayer>
  );
}
