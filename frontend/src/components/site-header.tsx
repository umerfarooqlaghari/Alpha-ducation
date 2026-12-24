import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "@/app/actions";
import { getUser } from "@/lib/session";
import { INSTRUCTOR_SITE } from "@/lib/sites";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { SearchForm } from "./search-form";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[75rem] flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5 sm:gap-x-5 sm:px-8">
        <Link href="/" className="rounded-lg py-1">
          <Logo className="h-7 sm:h-9" />
        </Link>
        <nav aria-label="Main" className="order-2 -ml-3 flex w-full gap-1 md:order-none md:ml-0 md:w-auto">
          <NavLink href="/">Courses</NavLink>
          <NavLink href="/learning">My learning</NavLink>
          <a href={INSTRUCTOR_SITE} className="nav-link">
            Teach
          </a>
        </nav>
        <div className="order-3 w-full md:order-none md:ml-auto md:w-auto md:max-w-sm md:flex-1">
          <SearchForm />
        </div>
        <nav aria-label="Account" className="ml-auto flex min-h-11 items-center gap-1 md:ml-0">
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
        <NavLink href="/login">Log in</NavLink>
        <Link href="/signup" className="btn btn-primary px-4">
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
        <form action={logOut} className="mt-4">
          <button className="btn btn-secondary w-full">Log out</button>
        </form>
      </div>
    </>
  );
}
