import type { Metadata } from "next";
import { categoryCovers } from "@/components/course-card";
import { CoursePlayer } from "@/components/course-player";
import { priceLabel } from "@/lib/courses";
import { getOpenCourse, getOpenLecture } from "@/lib/catalogue";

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
          <div className="flex max-w-[68ch] flex-col gap-2 rounded-xl bg-peach p-6">
            <p className="text-2xl font-bold">{priceLabel(course.priceCents)}</p>
            <p>This lecture is part of a paid course. You can&apos;t buy courses on Edlumio yet, but you will be able to soon.</p>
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
