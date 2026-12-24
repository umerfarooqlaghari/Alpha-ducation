import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormPage } from "@/components/form-page";
import { getCourse } from "@/lib/courses";
import { Studio } from "./studio";

export const metadata: Metadata = { title: "Make a video" };

export default async function StudioPage({ params }: PageProps<"/courses/[id]/lectures/[lectureId]/studio">) {
  const { id, lectureId } = await params;
  const course = await getCourse(id);
  const lecture = course.lectures.find((l) => l.id === lectureId);
  if (!lecture) notFound();

  return (
    <FormPage title={`Make a video for “${lecture.title}”`} back={{ href: `/courses/${id}/lectures/${lectureId}`, label: "Back to the lecture" }}>
      {course.priceCents === 0 ? (
        <p className="max-w-2xl rounded-xl bg-peach p-6">
          Edlumio hosts videos for paid courses. For a free course, put your video on YouTube or Vimeo and paste its link in the lecture.
        </p>
      ) : course.review === "InReview" ? (
        <p className="max-w-2xl rounded-xl bg-peach p-6">This course is in review. To change it, open the course and take it back from review.</p>
      ) : (
        <Studio courseId={id} lectureId={lectureId} script={lecture.script} slides={lecture.slides} />
      )}
    </FormPage>
  );
}
