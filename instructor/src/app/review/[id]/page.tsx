import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { priceLabel } from "@/lib/price";
import { getReview } from "@/lib/review";
import { HostedVideo } from "@/components/hosted-video";
import { loadReviewPlayer } from "../actions";
import { AnswerForm } from "../answer-form";

export const metadata: Metadata = { title: "Review a course" };

export default async function ReviewCoursePage({ params }: PageProps<"/review/[id]">) {
  const course = await getReview((await params).id);
  const waiting = course.review === "InReview";

  return (
    <>
      <div className="flex flex-col gap-3">
        <Link href="/review" className="back-link">
          <Icon name="back" />
          All reviews
        </Link>
        <h1 className="wrap-anywhere">{course.title}</h1>
        <p className="wrap-anywhere text-[#5f4551]">
          By {course.instructorName} ({course.instructorEmail}). {priceLabel(course.priceCents)}, {course.category}.
        </p>
        <p className="max-w-[68ch] whitespace-pre-line wrap-anywhere">{course.description}</p>
        {!waiting && (
          <p className="max-w-2xl rounded-xl bg-peach p-5">
            This course is live{course.buyers > 0 && `, and ${course.buyers} ${course.buyers === 1 ? "person has" : "people have"} bought it. If you take it down, they lose it too, so refund them in Stripe`}. Below is the instructor&apos;s own copy, which can have changes that students don&apos;t see yet.
          </p>
        )}
      </div>
      <section className="flex max-w-4xl flex-col gap-4">
        <h2>Lectures</h2>
        <ol className="flex flex-col gap-4">
          {course.lectures.map((lecture, i) => (
            <li key={lecture.id} className="card flex flex-col gap-3">
              <h3 className="text-lg leading-snug font-bold wrap-anywhere">
                {i + 1}. {lecture.title}
              </h3>
              {lecture.videoUrl && (
                <a href={lecture.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="link self-start break-all">
                  {lecture.videoUrl}
                </a>
              )}
              {lecture.streamId && <HostedVideo title={lecture.title} load={loadReviewPlayer.bind(null, course.id, lecture.id)} />}
              {lecture.notes && <p className="max-w-[68ch] whitespace-pre-line wrap-anywhere">{lecture.notes}</p>}
            </li>
          ))}
        </ol>
      </section>
      <AnswerForm id={course.id} version={course.version} waiting={waiting} />
    </>
  );
}
