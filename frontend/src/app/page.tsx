import Link from "next/link";
import { Certificate } from "@/components/certificate";

export default function Home() {
  return (
    <div className="flex flex-1 bg-mist">
      <div className="page grid items-center gap-12 md:grid-cols-2">
        <div className="flex flex-col items-start gap-6">
          <h1 className="text-4xl sm:text-5xl">
            Finish a course, earn a certificate
          </h1>
          <p className="max-w-md text-lg text-muted">
            Watch the video lessons, test yourself with quizzes, and get a
            certificate in your name at the end.
          </p>
          <div className="flex gap-3">
            <Link href="/signup" className="btn btn-primary">
              Sign up
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Log in
            </Link>
          </div>
        </div>
        <div className="md:justify-self-end">
          <Certificate name="" />
        </div>
      </div>
    </div>
  );
}
