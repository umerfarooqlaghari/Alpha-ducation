import type { Metadata } from "next";
import { getCourse } from "@/lib/courses";
import { CourseScreen } from "../course-screen";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: PageProps<"/courses/[id]">) {
  return <CourseScreen course={await getCourse((await params).id)} />;
}
