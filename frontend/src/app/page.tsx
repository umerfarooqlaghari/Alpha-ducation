import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CourseBrowser } from "@/components/course-browser";
import { CourseCover } from "@/components/course-cover";
import { getCatalogue } from "@/lib/catalogue";
import { INSTRUCTOR_SITE } from "@/lib/sites";

export default function Home() {
  return (
    <>
      <section className="bg-[#fff1e8]">
        <div className="page grid items-center gap-x-14 gap-y-8 py-12 md:grid-cols-2 lg:py-14">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-[2.125rem] leading-[1.08] tracking-[-0.035em] sm:text-5xl lg:text-[3.375rem] xl:text-7xl">
              Learn from anywhere and earn your certificate
            </h1>
            <p className="max-w-md text-lg text-[#5f4551] xl:max-w-xl xl:text-xl">
              Watch the video lessons, test yourself with quizzes, and get a
              certificate in your name when you finish.
            </p>
            <Link href="#courses" className="btn btn-primary min-h-13 px-7 text-lg">
              Start learning
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {(["dots", "arches", "chevrons", "stacks", "waves", "tiles"] as const).map((cover, i) => (
              <div key={cover} className="animate-settle" style={{ animationDelay: `${i * 70}ms` }}>
                <CourseCover cover={cover} className="aspect-square rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="courses" className="bg-white">
        <div className="page flex flex-col gap-6 py-12 lg:py-14">
          <div>
            <h2 className="text-3xl">Explore our courses</h2>
            <p className="mt-2 text-muted">
              From universities, companies, open source teams and our own
              instructors. Start any free course now, no account needed.
            </p>
          </div>
          <Suspense fallback={<p className="min-h-96 text-muted">Loading courses…</p>}>
            <Courses />
          </Suspense>
        </div>
      </section>

      <section id="teach" className="bg-plum text-white">
        <div className="page flex flex-wrap items-center justify-between gap-x-12 gap-y-6 py-12">
          <div className="flex max-w-xl flex-col gap-2">
            <h2 className="text-3xl">Teach what you know as an instructor</h2>
            <p className="text-lg text-[#f3d9dc]">
              Teaching has its own site. If you already learn here, log in
              there with the same account.
            </p>
          </div>
          <a href={INSTRUCTOR_SITE} className="btn btn-sun">
            Go to the instructor site
          </a>
        </div>
      </section>
    </>
  );
}

async function Courses() {
  await connection();
  const courses = await getCatalogue();
  if (!courses) {
    return (
      <p className="rounded-xl bg-peach p-6">
        We can&apos;t load the courses right now. Try again in a minute.
      </p>
    );
  }
  return <CourseBrowser courses={courses} />;
}
