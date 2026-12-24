"use client";

import { usePathname } from "next/navigation";
import { SearchForm } from "./search-form";

/** The header's search box. Left out where people log in or sign up, so nothing competes with the form. */
export function HeaderSearch() {
  const path = usePathname();
  // The empty box keeps the account links on the right.
  if (path === "/login" || path === "/signup") return <div className="hidden md:ml-auto md:block" />;

  return (
    <div className="order-3 w-full md:order-none md:ml-auto md:w-auto md:max-w-sm md:flex-1 xl:max-w-xl">
      <SearchForm />
    </div>
  );
}
