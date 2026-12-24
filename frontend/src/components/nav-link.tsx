"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A link that shows when the person is on its page, or on a page under one of `sections`. */
export function NavLink({
  href,
  sections = [href],
  children,
}: {
  href: string;
  sections?: string[];
  children: React.ReactNode;
}) {
  const path = usePathname();
  const current = sections.some((s) => path === s || (s !== "/" && path.startsWith(`${s}/`)));
  return (
    <Link href={href} aria-current={current ? "page" : undefined} className="nav-link">
      {children}
    </Link>
  );
}
