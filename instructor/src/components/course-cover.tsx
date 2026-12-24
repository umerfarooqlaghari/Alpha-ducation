import Image from "next/image";

const covers = ["dots", "tiles", "arches", "stacks", "chevrons", "waves"] as const;

export type Cover = (typeof covers)[number];

/** Picks a cover from the course's ID, so a course looks the same everywhere, on both sites. */
export function coverFor(courseId: string): Cover {
  let sum = 0;
  for (const char of courseId) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return covers[sum % covers.length];
}

/** Decorative artwork. Set its size and corners with `className`. */
export function CourseCover({ cover, className = "" }: { cover: Cover; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image
        src={`/covers/${cover}.svg`}
        alt=""
        fill
        unoptimized
        loading="eager"
        className="object-cover transition-transform duration-700 ease-soft group-hover:scale-105"
      />
    </div>
  );
}
