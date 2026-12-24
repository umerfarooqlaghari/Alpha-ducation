import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchForm } from "@/components/search-form";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="page flex flex-col gap-5">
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
  const query = String(q ?? "");
  return (
    <>
      <h1 className="wrap-anywhere">
        {query ? `No courses found for “${query}”` : "Search courses"}
      </h1>
      <p className="text-muted">The first courses haven&apos;t been published yet.</p>
      <div className="max-w-md">
        <SearchForm key={query} defaultValue={query} />
      </div>
    </>
  );
}
