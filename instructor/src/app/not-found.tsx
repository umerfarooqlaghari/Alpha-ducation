import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page flex flex-col items-start gap-4 py-16">
      <h1>We can&apos;t find this page</h1>
      <p className="text-muted">It may have been deleted, or the link may be wrong.</p>
      <Link href="/dashboard" className="btn btn-primary">
        Go to your dashboard
      </Link>
    </div>
  );
}
