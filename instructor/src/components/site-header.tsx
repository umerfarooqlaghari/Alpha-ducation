import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "@/app/actions";
import { getUser } from "@/lib/session";
import { STUDENT_SITE } from "@/lib/sites";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="bg-plum text-white">
      <div className="flex items-center gap-4 px-4 py-2 sm:gap-6 sm:px-6">
        <Link href="/" className="flex min-w-0 flex-wrap items-center gap-x-2.5 rounded-lg py-1">
          <Logo onDark className="h-8" />
          <span className="font-medium text-[#ffcb9e] max-sm:sr-only sm:text-lg">for instructors</span>
        </Link>
        <nav aria-label="Account" className="ml-auto flex min-h-11 shrink-0 items-center gap-4 sm:gap-6">
          <a href={STUDENT_SITE} className="hidden font-semibold hover:text-sun sm:block">
            Student site
          </a>
          <Suspense>
            <AccountNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function AccountNav() {
  // The header is on every page, so an API outage must not take the page down with it.
  const user = await getUser().catch(() => null);

  if (!user) {
    return (
      <>
        <Link href="/login" className="font-semibold hover:text-sun">
          Log in
        </Link>
        <Link href="/signup" className="btn btn-sun px-4">
          Sign up
        </Link>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        popoverTarget="profile-menu"
        aria-label="Your profile"
        className="profile-button"
      >
        {Array.from(user.fullName)[0]}
      </button>
      <div id="profile-menu" popover="auto" className="profile-menu">
        <p className="font-semibold wrap-anywhere">{user.fullName}</p>
        <p className="text-[0.9375rem] wrap-anywhere text-muted">{user.email}</p>
        <div className="mt-3 flex flex-col items-start gap-2">
          <Link href="/dashboard" className="link">
            Dashboard
          </Link>
          <Link href="/profile" className="link">
            Instructor profile
          </Link>
          <a href={STUDENT_SITE} className="link sm:hidden">
            Student site
          </a>
        </div>
        <form action={logOut} className="mt-4">
          <button className="btn btn-secondary w-full">Log out</button>
        </form>
      </div>
    </>
  );
}
