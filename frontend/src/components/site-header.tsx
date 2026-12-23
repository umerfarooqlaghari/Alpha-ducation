import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "@/app/actions";
import icon from "@/app/icon.svg";
import { getUser } from "@/lib/session";

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-3 border-b border-line px-4 py-3 sm:gap-x-6 sm:px-6">
      <Link href="/" className="flex items-center gap-2 font-bold sm:text-lg">
        <Image src={icon} alt="" width={32} height={32} />
        Alpha Education
      </Link>
      <Form
        action="/search"
        role="search"
        className="order-last w-full md:order-none md:max-w-xl md:flex-1"
      >
        <input
          type="search"
          name="q"
          required
          aria-label="Search courses"
          placeholder="Search courses"
          className="input"
        />
      </Form>
      <nav aria-label="Account" className="ml-auto flex h-11 items-center gap-3 sm:gap-4">
        <Suspense>
          <AccountNav />
        </Suspense>
      </nav>
    </header>
  );
}

async function AccountNav() {
  // The header is on every page, so an API outage must not take the page down with it.
  const user = await getUser().catch(() => null);

  if (!user) {
    return (
      <>
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Log in
        </Link>
        <Link href="/signup" className="btn btn-primary px-4 sm:px-5">
          Sign up
        </Link>
      </>
    );
  }

  return (
    <>
      <Link href="/learning" className="font-semibold hover:text-brand">
        My learning
      </Link>
      <button
        type="button"
        popoverTarget="profile-menu"
        aria-label="Your profile"
        className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-brand font-bold text-white uppercase hover:bg-brand-dark"
      >
        {Array.from(user.fullName)[0]}
      </button>
      <div
        id="profile-menu"
        popover="auto"
        className="card fixed top-16 right-4 left-auto m-0 w-64 shadow-lg sm:right-6"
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
