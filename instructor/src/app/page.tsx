import Link from "next/link";
import { Swash } from "@/components/swash";

export default function Home() {
  return (
    <section className="flex flex-1 items-center bg-marker">
      <div className="page flex flex-col items-start gap-7 lg:py-20">
        <h1 className="max-w-3xl text-4xl leading-tight sm:text-6xl sm:leading-tight">
          Teach what you know on <Swash>Alpha Education</Swash>
        </h1>
        <p className="max-w-xl text-lg">
          Create your instructor account, build your courses and add lectures.
          Class tools are being added next.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/signup" className="btn h-12 bg-ink px-7 text-lg text-white hover:bg-brand-dark">
            Start teaching
          </Link>
          <p>
            Already learning with us?{" "}
            <Link href="/login" className="font-semibold underline underline-offset-2">
              Log in with your student account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
