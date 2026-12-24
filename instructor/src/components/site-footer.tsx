import { STUDENT_SITE } from "@/lib/sites";

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-8 font-semibold sm:px-6">
        <p>Alpha Education for instructors</p>
        <a href={STUDENT_SITE} className="underline underline-offset-2 hover:text-marker">
          Go to the student site
        </a>
      </div>
    </footer>
  );
}
