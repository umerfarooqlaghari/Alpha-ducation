import type { Metadata } from "next";
import { load } from "@/lib/courses";
import { INSTRUCTOR_SHARE } from "@/lib/terms";

export const metadata: Metadata = { title: "Sales" };

type Sale = {
  id: string;
  courseTitle: string;
  priceCents: number;
  /** Both are null until Stripe has worked out its fee. */
  feeCents: number | null;
  instructorCents: number | null;
  isRefunded: boolean;
  paidAtUtc: string | null;
};

const money = (cents: number | null) => (cents === null ? "Not known yet" : `$${(cents / 100).toFixed(2)}`);
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function SalesPage() {
  const { totalCents, sales } = await load<{ totalCents: number; sales: Sale[] }>("/payments/sales");
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1>Sales</h1>
        <p className="max-w-[64ch] text-[#5f4551]">
          You get {INSTRUCTOR_SHARE}% of what&apos;s left of each sale after the card fee. We pay it by the end of the following month.
        </p>
      </div>
      {sales.length === 0 ? (
        <p className="max-w-xl rounded-xl bg-peach p-6">No sales yet. They show up here as soon as someone buys one of your courses.</p>
      ) : (
        <>
          <p>
            <span className="block text-muted">Your share of all sales</span>
            <span className="text-3xl font-bold">{money(totalCents)}</span>
          </p>
          <div className="overflow-x-auto rounded-xl border border-line bg-white" tabIndex={0} role="region" aria-label="All sales">
            <table className="w-full min-w-2xl text-left">
              <thead>
                <tr className="border-b border-line [&>th]:px-5 [&>th]:py-3">
                  <th>Course</th>
                  <th>Date</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Card fee</th>
                  <th className="text-right">Your share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sales.map((sale) => (
                  <tr key={sale.id} className="[&>td]:px-5 [&>td]:py-3">
                    <td className="font-semibold wrap-anywhere">{sale.courseTitle}</td>
                    <td className="whitespace-nowrap">{sale.paidAtUtc && day.format(new Date(sale.paidAtUtc))}</td>
                    <td className="text-right tabular-nums">{money(sale.priceCents)}</td>
                    <td className="text-right tabular-nums">{money(sale.feeCents)}</td>
                    <td className="text-right font-semibold tabular-nums">{sale.isRefunded ? "Refunded" : money(sale.instructorCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
