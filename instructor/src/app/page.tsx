import Link from "next/link";
import { CourseCover } from "@/components/course-cover";

export default function Home() {
  return (
    <section className="grid flex-1 bg-[#fff1e8] lg:grid-cols-[1.15fr_1fr]">
      <div className="flex flex-col items-start justify-center gap-6 px-4 py-14 sm:px-10 lg:py-24 lg:pl-[max(2.5rem,calc(50vw-37.500rem))]">
        <h1 className="max-w-2xl text-[2.375rem] leading-[1.06] tracking-[-0.035em] sm:text-6xl">
          Teach what you know on Alpha Education
        </h1>
        <p className="max-w-lg text-lg text-[#5f4551]">
          Build courses from your lectures, make a class, and invite your
          students by email.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/signup" className="btn btn-primary min-h-13 px-7 text-lg">
            Start teaching
          </Link>
          <p>
            Already learning with us?{" "}
            <Link href="/login" className="link">
              Log in with your student account
            </Link>
          </p>
        </div>
      </div>
      <CourseCover cover="arches" className="min-h-64" />
    </section>
  );
}
