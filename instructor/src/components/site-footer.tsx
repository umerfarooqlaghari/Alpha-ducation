import { STUDENT_SITE } from "@/lib/sites";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6 text-[0.9375rem] text-muted sm:px-6">
        <p>Alpha Education for instructors</p>
        <a href={STUDENT_SITE} className="link">
          Go to the student site
        </a>
      </div>
    </footer>
  );
}
