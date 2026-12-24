import Link from "next/link";
import { Icon } from "./icons";

/** A page with one form, under a link back to where the person came from. */
export function FormPage({
  title,
  back,
  children,
}: {
  title: string;
  back: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Link href={back.href} className="back-link">
          <Icon name="back" />
          <span className="truncate">{back.label}</span>
        </Link>
        <h1>{title}</h1>
      </div>
      {children}
    </>
  );
}
