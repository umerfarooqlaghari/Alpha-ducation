import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { getCourse } from "@/lib/courses";
import { deleteLecture } from "../../../actions";
import { CourseScreen } from "../../../course-screen";
import { LectureForm } from "../../../lecture-form";

export const metadata: Metadata = { title: "Edit lecture" };

export default async function EditLecturePage({
  params,
}: PageProps<"/courses/[id]/lectures/[lectureId]">) {
  const { id, lectureId } = await params;
  const course = await getCourse(id);
  const index = course.lectures.findIndex((l) => l.id === lectureId);
  const lecture = course.lectures[index];
  if (!lecture) notFound();

  return (
    <CourseScreen course={course} lectureId={lecture.id}>
      <div key={lecture.id} className="animate-settle">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2>Lecture {index + 1}</h2>
          <DeleteButton
            label="Delete lecture"
            question={`This deletes “${lecture.title}”. You can't undo it.`}
            action={deleteLecture.bind(null, course.id, lecture.id)}
          />
        </div>
        <LectureForm
          courseId={course.id}
          lectureId={lecture.id}
          lecture={{ title: lecture.title, notes: lecture.notes, videoUrl: lecture.videoUrl ?? "" }}
        />
      </div>
    </CourseScreen>
  );
}
