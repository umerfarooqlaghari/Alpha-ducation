import type { Review } from "@/lib/courses";

const looks: Record<Review, [label: string, className: string]> = {
  Draft: ["Draft", "bg-[#f1e7e6] text-[#5f4551]"],
  InReview: ["In review", "bg-[#ffe9b8] text-[#5c3c00]"],
  SentBack: ["Needs changes", "bg-[#fde4e4] text-danger"],
  Approved: ["Live", "bg-[#d9f0e3] text-[#0f5132]"],
};

export function ReviewBadge({ review, isPublic }: { review: Review; isPublic: boolean }) {
  const [label, className] = looks[review];
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {isPublic && review !== "Approved" && <Badge className={looks.Approved[1]}>Live</Badge>}
      <Badge className={className}>{isPublic && review === "Draft" ? "Unsent changes" : label}</Badge>
    </span>
  );
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${className}`}>{children}</span>;
}
