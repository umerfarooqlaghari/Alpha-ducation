import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="page flex flex-col gap-4">
      <Suspense>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// shortcut: there are no courses to search yet, query the API here once the catalogue exists
async function Results({
  searchParams,
}: Pick<PageProps<"/search">, "searchParams">) {
  const { q } = await searchParams;
  return (
    <>
      <h1 className="wrap-anywhere">
        {q ? `No courses found for “${q}”` : "Search courses"}
      </h1>
      <p className="text-muted">The first courses haven&apos;t been published yet.</p>
    </>
  );
}
