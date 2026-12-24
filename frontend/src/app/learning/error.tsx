"use client";

export default function LearningError({ retry }: { retry: () => void }) {
  return (
    <div className="page flex flex-col items-start gap-4 py-16">
      <h1>We can&apos;t load your account</h1>
      <p className="text-muted">The server isn&apos;t responding right now.</p>
      <button onClick={() => retry()} className="btn btn-primary">
        Try again
      </button>
    </div>
  );
}
