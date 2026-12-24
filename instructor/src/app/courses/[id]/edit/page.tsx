import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { FormPage } from "@/components/form-page";
import { getCourse } from "@/lib/courses";
import { deleteCourse } from "../../actions";
import { CourseForm } from "../../course-form";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: PageProps<"/courses/[id]/edit">) {
  const course = await getCourse((await params).id);
  return (
    <FormPage title="Edit course" back={{ href: `/courses/${course.id}`, label: course.title }}>
      <CourseForm courseId={course.id} course={course} />
      <DeleteButton
        label="Delete course"
        question="This deletes the course and all its lectures, and students in your classes lose it. You can't undo it."
        action={deleteCourse.bind(null, course.id)}
      />
    </FormPage>
  );
}
