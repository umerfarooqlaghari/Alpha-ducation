import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { FormPage } from "@/components/form-page";
import { getCourse } from "@/lib/courses";
import { deleteLecture } from "../../../actions";
import { LectureForm } from "../../../lecture-form";

export const metadata: Metadata = { title: "Edit lecture" };

export default async function EditLecturePage({
  params,
}: PageProps<"/courses/[id]/lectures/[lectureId]">) {
  const { id, lectureId } = await params;
  const course = await getCourse(id);
  const lecture = course.lectures.find((l) => l.id === lectureId);
  if (!lecture) notFound();

  return (
    <FormPage title="Edit lecture" back={{ href: `/courses/${course.id}`, label: course.title }}>
      <LectureForm
        courseId={course.id}
        lectureId={lecture.id}
        lecture={{ ...lecture, videoUrl: lecture.videoUrl ?? "" }}
      />
      <DeleteButton
        label="Delete lecture"
        question="This deletes the lecture. You can't undo it."
        action={deleteLecture.bind(null, course.id, lecture.id)}
      />
    </FormPage>
  );
}
