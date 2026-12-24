import type { Metadata } from "next";
import { FormPage } from "@/components/form-page";
import { getCourse } from "@/lib/courses";
import { LectureForm } from "../../../lecture-form";

export const metadata: Metadata = { title: "New lecture" };

export default async function NewLecturePage({ params }: PageProps<"/courses/[id]/lectures/new">) {
  const course = await getCourse((await params).id);
  return (
    <FormPage title="New lecture" back={{ href: `/courses/${course.id}`, label: course.title }}>
      <LectureForm courseId={course.id} />
    </FormPage>
  );
}
