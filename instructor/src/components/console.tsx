import { NavLink } from "./nav-link";

/** The frame round every page where an instructor works: links on the left, or on top on small screens. */
export function Console({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid flex-1 grid-rows-[auto_1fr] lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:grid-rows-1">
      <nav
        aria-label="Instructor"
        className="flex gap-1 border-line bg-white px-3 py-2 max-lg:border-b lg:flex-col lg:border-r lg:py-5"
      >
        <NavLink href="/dashboard" sections={["/dashboard", "/courses", "/classes"]}>
          Dashboard
        </NavLink>
        <NavLink href="/profile">Profile</NavLink>
      </nav>
      <div className="flex min-w-0 flex-col gap-8 px-4 py-8 pb-16 sm:px-8 lg:px-10">{children}</div>
    </div>
  );
}
