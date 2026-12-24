import Link from "next/link";
import { STUDENT_SITE } from "@/lib/sites";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6 text-[0.9375rem] text-muted sm:px-6">
        <p>Edlumio for instructors</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/terms" className="link">
            Instructor terms
          </Link>
          <a href={STUDENT_SITE} className="link">
            Go to the student site
          </a>
        </div>
      </div>
    </footer>
  );
}
