import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "@/app/actions";
import icon from "@/app/icon.svg";
import { getUser } from "@/lib/session";
import { INSTRUCTOR_SITE } from "@/lib/sites";

const links = [
  { href: "/", label: "Home" },
  { href: "/#courses", label: "Courses" },
  { href: INSTRUCTOR_SITE, label: "Teach" },
];

export function SiteHeader() {
  return (
    <header className="bg-brand text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:gap-x-8 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-extrabold sm:text-lg">
          <Image src={icon} alt="" width={32} height={32} />
          Alpha Education
        </Link>
        <nav
          aria-label="Main"
          className="order-last flex w-full gap-6 md:order-none md:w-auto"
        >
          {links.map(({ href, label }) => (
            <Link key={href} href={href} className="py-2 font-semibold hover:text-marker">
              {label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Account" className="ml-auto flex h-11 items-center gap-3 sm:gap-5">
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
        <Link href="/login" className="font-semibold hover:text-marker">
          Log in
        </Link>
        <Link href="/signup" className="btn btn-accent px-4 sm:px-5">
          Sign up
        </Link>
      </>
    );
  }

  return (
    <>
      <Link href="/learning" className="font-semibold hover:text-marker">
        My learning
      </Link>
      <button
        type="button"
        popoverTarget="profile-menu"
        aria-label="Your profile"
        className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-marker font-extrabold text-ink uppercase hover:bg-[#ffb700]"
      >
        {Array.from(user.fullName)[0]}
      </button>
      <div
        id="profile-menu"
        popover="auto"
        className="card fixed top-16 right-4 left-auto m-0 w-64 text-ink shadow-lg xl:right-[calc(50vw-34.500rem)]"
      >
        <p className="font-semibold wrap-anywhere">{user.fullName}</p>
        <p className="text-sm wrap-anywhere text-muted">{user.email}</p>
        <form action={logOut} className="mt-4">
          <button className="btn btn-secondary w-full">Log out</button>
        </form>
      </div>
    </>
  );
}
