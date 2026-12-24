import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BuyCourse } from "@/components/buy-course";
import { categoryCovers } from "@/components/course-card";
import { CoursePlayer } from "@/components/course-player";
import { StickyNotes } from "@/components/sticky-notes";
import { priceLabel } from "@/lib/courses";
import { getOffer, getOpenCourse, getOpenLecture } from "@/lib/catalogue";
import { getNotes } from "@/lib/notes";

type Props = PageProps<"/courses/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, description } = await getOpenCourse((await params).id);
  return { title, description };
}

export default async function OpenCoursePage({ params, searchParams }: Props) {
  const course = await getOpenCourse((await params).id);
  const { lecture: wanted } = await searchParams;
  const index = Math.max(0, course.lectures.findIndex((l) => l.id === wanted));
  const lecture = await getOpenLecture(course.id, course.lectures[index].id);

  return (
    <CoursePlayer
      course={course}
      path={`/courses/${course.id}`}
      back={{ href: "/#courses", label: "All courses" }}
      cover={categoryCovers[course.category]}
      index={index}
      videoUrl={lecture.videoUrl}
      notes={
        lecture.locked ? (
          <div className="flex max-w-[68ch] flex-col items-start gap-3 rounded-xl bg-peach p-6">
            <Suspense fallback={<p className="text-2xl font-bold">{priceLabel(course.priceCents)}</p>}>
              <Offer id={course.id} priceCents={course.priceCents} lectureId={lecture.id} />
            </Suspense>
          </div>
        ) : lecture.plainText ? (
          lecture.notes && (
            <p className="max-w-[68ch] border-t border-line pt-7 whitespace-pre-line wrap-anywhere">{lecture.notes}</p>
          )
        ) : lecture.notes && (
          // The library script wrote this HTML and removed everything unsafe from it.
          <div
            className="lesson border-t border-line pt-7"
            dangerouslySetInnerHTML={{ __html: lecture.notes }}
          />
        )
      }
      tools={
        !lecture.locked && (
          <Suspense key={lecture.id}>
            <Notes courseId={course.id} lectureId={lecture.id} />
          </Suspense>
        )
      }
    >
      <p className="wrap-anywhere">
        By <span className="font-semibold">{course.provider}</span>
      </p>
      {course.credit && course.sourceUrl && (
        <p className="text-[0.9375rem] wrap-anywhere text-muted">
          {course.credit}{" "}
          <a href={course.sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
            See the original
          </a>
        </p>
      )}
    </CoursePlayer>
  );
}

async function Notes({ courseId, lectureId }: { courseId: string; lectureId: string }) {
  return <StickyNotes courseId={courseId} lectureId={lectureId} notes={await getNotes(courseId, lectureId)} />;
}

async function Offer({ id, priceCents, lectureId }: { id: string; priceCents: number; lectureId: string }) {
  const { owned, canBuy } = await getOffer(id);
  if (owned) {
    return (
      <>
        <p>You have this course.</p>
        <Link href={`/learning/courses/${id}?lecture=${lectureId}`} className="btn btn-primary">
          Open this lecture
        </Link>
      </>
    );
  }
  return (
    <>
      <p className="text-2xl font-bold">{priceLabel(priceCents)}</p>
      {canBuy ? (
        <>
          <p>Pay once and keep the course. It comes with AI quizzes on its lectures.</p>
          <BuyCourse courseId={id} price={priceLabel(priceCents)} />
          <p className="text-[0.9375rem] text-muted">You pay on Stripe&apos;s page. Edlumio never sees your card.</p>
        </>
      ) : (
        <p>This lecture is part of a paid course. You can&apos;t buy courses on Edlumio yet, but you will be able to soon.</p>
      )}
    </>
  );
}
