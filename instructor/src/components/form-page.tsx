import Link from "next/link";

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
    <div className="page flex max-w-2xl flex-col items-start gap-6">
      <Link href={back.href} className="link wrap-anywhere">
        {back.label}
      </Link>
      <h1>{title}</h1>
      {children}
    </div>
  );
}
