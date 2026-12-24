import type { Metadata } from "next";
import { getCourse } from "@/lib/courses";
import { CourseScreen } from "../../../course-screen";
import { LectureForm } from "../../../lecture-form";

export const metadata: Metadata = { title: "New lecture" };

export default async function NewLecturePage({ params }: PageProps<"/courses/[id]/lectures/new">) {
  const course = await getCourse((await params).id);
  return (
    <CourseScreen course={course}>
      <h2 className="mb-5">New lecture</h2>
      <LectureForm courseId={course.id} />
    </CourseScreen>
  );
}
