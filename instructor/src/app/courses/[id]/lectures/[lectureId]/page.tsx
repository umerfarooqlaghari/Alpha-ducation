import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { getCourse } from "@/lib/courses";
import { HostedVideo } from "@/components/hosted-video";
import { deleteLecture, loadPlayer, removeVideo } from "../../../actions";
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
        {lecture.goal && (
          <p className="mb-5 rounded-lg bg-peach px-4 py-3 wrap-anywhere">
            <span className="font-semibold">Goal:</span> {lecture.goal}
          </p>
        )}
        <LectureForm
          isPaid={course.priceCents > 0}
          video={
            lecture.isHosted ? (
              <div className="flex flex-col items-start gap-2">
                <p className="font-semibold">Video</p>
                <div className="w-full">
                  <HostedVideo title={lecture.title} load={loadPlayer.bind(null, course.id, lecture.id)} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href={`/courses/${course.id}/lectures/${lecture.id}/studio`} className="btn btn-secondary">
                    Replace it
                  </Link>
                  <button formAction={removeVideo.bind(null, course.id, lecture.id)} formNoValidate className="btn text-danger hover:bg-danger/5">
                    Remove the video
                  </button>
                </div>
              </div>
            ) : undefined
          }
          courseId={course.id}
          lectureId={lecture.id}
          lecture={{ title: lecture.title, notes: lecture.notes, videoUrl: lecture.videoUrl ?? "" }}
        />
      </div>
    </CourseScreen>
  );
}
