import type { Metadata } from "next";
import { coverFor } from "@/components/course-cover";
import { CoursePlayer } from "@/components/course-player";
import { LessonQuiz } from "@/components/lesson-quiz";
import { StickyNotes } from "@/components/sticky-notes";
import { getCourse, getPlayer } from "@/lib/learning";
import { getNotes } from "@/lib/notes";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({
  params,
  searchParams,
}: PageProps<"/learning/courses/[id]">) {
  const course = await getCourse((await params).id);
  const { lecture: wanted } = await searchParams;
  const index = Math.max(0, course.lectures.findIndex((l) => l.id === wanted));
  const lecture = course.lectures[index];
  const [player, stickyNotes] = lecture
    ? await Promise.all([lecture.isHosted ? getPlayer(course.id, lecture.id) : null, getNotes(course.id, lecture.id)])
    : [null, null];

  return (
    <CoursePlayer
      course={{
        ...course,
        lectures: course.lectures.map(({ id, title, notes, videoUrl, isHosted }) => ({
          id,
          title,
          hasNotes: Boolean(notes),
          hasVideo: isHosted || Boolean(videoUrl),
        })),
      }}
      path={`/learning/courses/${course.id}`}
      back={{ href: "/learning", label: "My learning" }}
      cover={coverFor(course.id)}
      index={index}
      videoUrl={lecture?.videoUrl ?? null}
      hosted={lecture?.isHosted ? { url: player } : undefined}
      notes={
        lecture?.notes && (
          <section className="flex max-w-[68ch] flex-col gap-3 border-t border-line pt-7">
            <h2 className="text-xl">Notes</h2>
            <p className="text-[1.0625rem] leading-relaxed whitespace-pre-line wrap-anywhere">{lecture.notes}</p>
          </section>
        )
      }
      tools={
        lecture && (
          <>
            {course.priceCents > 0 && <LessonQuiz key={`quiz-${lecture.id}`} courseId={course.id} lectureId={lecture.id} />}
            <StickyNotes key={lecture.id} courseId={course.id} lectureId={lecture.id} notes={stickyNotes} />
          </>
        )
      }
    >
      <p className="font-semibold wrap-anywhere">{course.instructorName}</p>
    </CoursePlayer>
  );
}
