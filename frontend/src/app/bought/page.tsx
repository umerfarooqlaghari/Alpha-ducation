import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { send } from "@/lib/send";

export const metadata: Metadata = { title: "Your payment" };

/** Where Stripe sends people after they paid. The API asks Stripe itself whether they did. */
export default async function BoughtPage({ searchParams }: PageProps<"/bought">) {
  const { session } = await searchParams;
  const { data } = await send<{ courseId: string; owned: boolean }>("POST", "/payments/return", { session: String(session) }, { seconds: 30 });
  if (data?.owned) redirect(`/learning/courses/${data.courseId}`);

  return (
    <div className="page flex max-w-2xl flex-col items-start gap-4 py-16">
      <h1>We&apos;re waiting for your payment</h1>
      <p>
        Some payments take a few minutes to arrive. Your course then shows up in My learning. You don&apos;t need to pay again.
      </p>
      <Link href="/learning" className="btn btn-primary">
        Go to My learning
      </Link>
    </div>
  );
}
