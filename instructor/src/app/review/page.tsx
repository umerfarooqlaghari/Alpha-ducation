import type { Metadata } from "next";
import Link from "next/link";
import { priceLabel } from "@/lib/price";
import { getReviews, type ReviewItem } from "@/lib/review";

export const metadata: Metadata = { title: "Review courses" };

export default async function ReviewPage() {
  const { waiting, public: live } = await getReviews();
  return (
    <>
      <h1>Review courses</h1>
      <Section title="Waiting for you" empty="Nothing to review right now." courses={waiting} />
      <Section title="Live on Edlumio" empty="No instructor's course is live yet." courses={live} />
    </>
  );
}

function Section({ title, empty, courses }: { title: string; empty: string; courses: ReviewItem[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2>{title}</h2>
      {courses.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-6">{empty}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {courses.map((course) => (
            <li key={course.id}>
              <Link
                href={`/review/${course.id}`}
                className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 transition-colors -outline-offset-3 hover:bg-[#fdf6f4] sm:px-5"
              >
                <span className="min-w-0">
                  <span className="block text-[1.0625rem] font-semibold wrap-anywhere">{course.title}</span>
                  <span className="text-[0.9375rem] wrap-anywhere text-muted">By {course.instructorName}</span>
                </span>
                <span className="text-[0.9375rem] text-[#5f4551]">
                  {priceLabel(course.priceCents)}, {course.lectureCount === 1 ? "1 lecture" : `${course.lectureCount} lectures`}
                  {course.isPublic && ", update of a live course"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
