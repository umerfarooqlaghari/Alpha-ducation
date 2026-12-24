import Link from "next/link";
import { CourseBrowser } from "@/components/course-browser";
import { HeroArt } from "@/components/hero-art";
import { SearchForm } from "@/components/search-form";
import { Swash } from "@/components/swash";
import { sampleCourses } from "@/lib/courses";
import { INSTRUCTOR_SITE } from "@/lib/sites";

export default function Home() {
  return (
    <>
      <section className="bg-brand text-white">
        <div className="page grid items-center gap-10 md:grid-cols-2 lg:py-14">
          <div className="flex flex-col items-start gap-7">
            <h1 className="text-4xl leading-tight sm:text-5xl sm:leading-tight">
              Learn from anywhere and earn your{" "}
              <span className="text-marker">
                <Swash>certificate</Swash>
              </span>
            </h1>
            <p className="max-w-md text-lg">
              Watch the video lessons, test yourself with quizzes, and get a
              certificate in your name when you finish.
            </p>
            <Link href="/signup" className="btn btn-accent h-12 px-7 text-lg">
              Start learning
            </Link>
          </div>
          <HeroArt />
        </div>
      </section>

      <section id="courses" className="page flex flex-col gap-8 lg:py-16">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <h2 className="text-3xl">
            Explore our <Swash>courses</Swash>
          </h2>
          <SearchForm />
        </div>
        <p className="border-l-4 border-coral pl-4">
          These are sample cards that show how courses will look. The first real
          courses are being prepared.
        </p>
        <CourseBrowser courses={sampleCourses} sample />
      </section>

      <section id="teach" className="page pt-0 lg:pb-16">
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-lg bg-marker p-8 sm:p-12">
          <div className="flex max-w-xl flex-col gap-5">
            <h2 className="text-3xl">
              Teach what you know as an <Swash>instructor</Swash>
            </h2>
            <p className="text-lg">
              Teaching has its own site. If you already learn here, log in
              there with the same account.
            </p>
          </div>
          <a href={INSTRUCTOR_SITE} className="btn h-12 bg-ink px-7 text-white hover:bg-brand-dark">
            Go to the instructor site
          </a>
        </div>
      </section>
    </>
  );
}
