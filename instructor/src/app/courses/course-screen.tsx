import Link from "next/link";
import { Icon } from "@/components/icons";
import { LectureStrip } from "@/components/lecture-strip";
import { ReviewBadge } from "@/components/review-badge";
import { type Course, load } from "@/lib/courses";
import { priceLabel } from "@/lib/price";
import { LectureList } from "./lecture-list";
import { ReviewPanel } from "./review-panel";

/** A course with its lectures. `children` is the lecture form that is open beside the list. */
export async function CourseScreen({
  course,
  lectureId,
  children,
}: {
  course: Course;
  lectureId?: string;
  children?: React.ReactNode;
}) {
  const { acceptedTerms } = await load<{ acceptedTerms: boolean }>("/instructor/profile");
  return (
    <>
      <div className="flex flex-col gap-3">
        <Link href="/dashboard" className="back-link">
          <Icon name="back" />
          Dashboard
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <div className="min-w-0 flex-[1_1_24rem]">
            <h1 className="wrap-anywhere">{course.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="font-semibold">{priceLabel(course.priceCents)}</span>
              {course.category && <span className="text-muted">{course.category}</span>}
              <ReviewBadge review={course.review} isPublic={course.isPublic} />
            </p>
            <p className={`mt-2 max-w-[64ch] whitespace-pre-line wrap-anywhere text-[#5f4551] ${children ? "max-lg:hidden" : ""}`}>
              {course.description}
            </p>
          </div>
          <Link href={`/courses/${course.id}/edit`} className="btn btn-secondary">
            Edit details
          </Link>
        </div>
        <div className="mt-2">
          <LectureStrip lectures={course.lectures} />
        </div>
      </div>
      {!children && <ReviewPanel course={course} termsAccepted={acceptedTerms} />}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <h2>Lectures</h2>
            <Link href={`/courses/${course.id}/lectures/new`} className="btn btn-secondary">
              <Icon name="plus" />
              Add a lecture
            </Link>
          </div>
          {course.lectures.length === 0 ? (
            <p className="rounded-xl border border-line bg-white p-6">
              No lectures yet. Each lecture can have a video link, notes, or both.
            </p>
          ) : (
            <LectureList courseId={course.id} lectures={course.lectures} currentId={lectureId} />
          )}
        </section>
        {/* On a small screen the open form comes before the list, so nobody has to scroll to find it. */}
        <section className={`card min-w-0 ${children ? "max-lg:order-first" : "max-lg:hidden"}`}>
          {children ?? <p className="text-[#5f4551]">Pick a lecture to edit it, or add a new one.</p>}
        </section>
      </div>
    </>
  );
}
