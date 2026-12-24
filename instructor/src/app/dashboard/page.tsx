import type { Metadata } from "next";
import Link from "next/link";
import { requireInstructor } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireInstructor();

  return (
    <>
      <div className="bg-marker">
        <h1 className="page text-4xl wrap-anywhere">Welcome, {user.fullName}</h1>
      </div>
      <section className="page flex flex-col gap-5">
        <h2>Your courses</h2>
        <div className="flex flex-col items-start gap-4 rounded-lg bg-mist p-8">
          <div>
            <p className="text-lg font-bold">You&apos;re set up to teach</p>
            <p>The course builder is being added next, and will open here.</p>
          </div>
          <Link href="/profile" className="btn btn-primary">
            Edit your profile
          </Link>
        </div>
      </section>
    </>
  );
}
