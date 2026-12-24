import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { FormPage } from "@/components/form-page";
import { getCourse } from "@/lib/courses";
import { priceText } from "@/lib/price";
import { deleteCourse } from "../../actions";
import { CourseForm } from "../../course-form";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: PageProps<"/courses/[id]/edit">) {
  const course = await getCourse((await params).id);
  return (
    <FormPage title="Edit course" back={{ href: `/courses/${course.id}`, label: course.title }}>
      {course.review === "InReview" ? (
        <p className="max-w-2xl rounded-xl bg-peach p-6">
          This course is in review. To change it, open the course and take it back from review.
        </p>
      ) : (
        <CourseForm
          courseId={course.id}
          course={{
            title: course.title,
            description: course.description,
            category: course.category ?? "",
            price: priceText(course.priceCents),
          }}
        />
      )}
      <DeleteButton
        label="Delete course"
        question="This deletes the course and all its lectures. Students in your classes lose it, and people who bought it keep it. You can't undo it."
        action={deleteCourse.bind(null, course.id)}
      />
    </FormPage>
  );
}
