import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "My learning" };

export default function LearningPage() {
  return (
    <Suspense fallback={<p className="page text-muted">Loading your account…</p>}>
      <Learning />
    </Suspense>
  );
}

async function Learning() {
  const user = await getUser();
  if (!user) redirect("/login");

  return (
    <>
      <div className="bg-marker">
        <h1 className="page text-4xl wrap-anywhere">Welcome, {user.fullName}</h1>
      </div>
      <section className="page flex flex-col gap-5">
        <h2>Your courses</h2>
        <div className="flex flex-col items-start gap-4 rounded-lg bg-mist p-8">
          <div>
            <p className="text-lg font-bold">You haven&apos;t joined a course yet</p>
            <p>
              The first courses are being prepared. Any course you join will
              show up here.
            </p>
          </div>
          <Link href="/#courses" className="btn btn-primary">
            See what&apos;s coming
          </Link>
        </div>
      </section>
    </>
  );
}
