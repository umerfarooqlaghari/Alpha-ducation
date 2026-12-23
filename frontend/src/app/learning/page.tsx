import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "My learning" };

export default function LearningPage() {
  return (
    <div className="page flex flex-col gap-8">
      <Suspense fallback={<p className="text-muted">Loading your account…</p>}>
        <Learning />
      </Suspense>
    </div>
  );
}

async function Learning() {
  const user = await getUser();
  if (!user) redirect("/login");

  return (
    <>
      <h1 className="wrap-anywhere">Welcome, {user.fullName}</h1>
      <section className="flex flex-col gap-4">
        <h2>Your courses</h2>
        <div className="card">
          <p className="font-semibold">You haven&apos;t joined a course yet</p>
          <p className="text-muted">
            The first courses are being prepared. Any course you join will show
            up here.
          </p>
        </div>
      </section>
    </>
  );
}
