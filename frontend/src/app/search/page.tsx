import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseCard } from "@/components/course-card";
import { SearchForm } from "@/components/search-form";
import { getCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="page flex flex-col gap-6 pb-16">
      <Suspense>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({
  searchParams,
}: Pick<PageProps<"/search">, "searchParams">) {
  const { q } = await searchParams;
  const query = String(q ?? "").trim();
  const courses = await getCatalogue();

  // Every word has to appear somewhere. Courses with a word in the title come first.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const inTitle = (title: string) => words.filter((word) => title.toLowerCase().includes(word)).length;
  const found = (courses ?? [])
    .filter((c) => {
      const text = `${c.title} ${c.description} ${c.provider} ${c.category}`.toLowerCase();
      return words.length > 0 && words.every((word) => text.includes(word));
    })
    .sort((a, b) => inTitle(b.title) - inTitle(a.title));

  return (
    <>
      <h1 className="wrap-anywhere">
        {!query
          ? "Search courses"
          : !courses
            ? "Search isn’t working right now"
            : found.length === 0
              ? `No courses found for “${query}”`
              : `${found.length} ${found.length === 1 ? "course" : "courses"} for “${query}”`}
      </h1>
      {query && !courses && <p className="text-muted">We can&apos;t reach the server. Try again in a minute.</p>}
      {query && courses && found.length === 0 && (
        <p className="text-muted">Try fewer words, or a topic such as “python” or “marketing”.</p>
      )}
      <div className="w-full max-w-md">
        <SearchForm key={query} defaultValue={query} />
      </div>
      {found.length > 0 && (
        <ul className="grid gap-x-7 gap-y-10 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {found.map((course) => (
            <li key={course.id}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
