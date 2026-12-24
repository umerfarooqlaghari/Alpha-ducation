import type { Category } from "@/lib/courses";

const art: Record<Category, { background: string; shapes: React.ReactNode }> = {
  Design: {
    background: "#ff6242",
    shapes: (
      <>
        <circle cx="120" cy="80" r="52" fill="#ffc91f" />
        <path d="M150 132V28l90 104z" fill="#0b1f18" />
        <rect x="222" y="26" width="58" height="58" fill="#fff" />
      </>
    ),
  },
  Development: {
    background: "#0b1f18",
    shapes: (
      <g fill="none" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round">
        <path d="M118 42 78 80l40 38" stroke="#ffc91f" />
        <path d="m202 42 40 38-40 38" stroke="#ffc91f" />
        <path d="m176 32-32 96" stroke="#ff6242" />
      </g>
    ),
  },
  "Data science": {
    background: "#ffc91f",
    shapes: (
      <>
        <path d="M62 96h34v64H62zM162 74h34v86h-34z" fill="#00794c" />
        <path d="M112 58h34v102h-34zM212 34h34v126h-34z" fill="#0b1f18" />
        <circle cx="268" cy="36" r="14" fill="#ff6242" />
      </>
    ),
  },
  Business: {
    background: "#00794c",
    shapes: (
      <>
        <path d="M40 160v-34h60V98h60V70h60V42h60v118z" fill="#ffc91f" />
        <path d="M250 42V8l34 12-34 12" fill="#ff6242" stroke="#0b1f18" strokeWidth="5" strokeLinejoin="round" />
      </>
    ),
  },
  Finance: {
    background: "#0b1f18",
    shapes: (
      <>
        <circle cx="116" cy="80" r="46" fill="#ffc91f" />
        <circle cx="166" cy="80" r="46" fill="#ff6242" />
        <circle cx="216" cy="80" r="46" fill="#00a567" />
      </>
    ),
  },
  Marketing: {
    background: "#ff6242",
    shapes: (
      <>
        <path d="M96 62h38l74-36v108l-74-36H96z" fill="#fff" />
        <path d="M112 98h24l10 36h-24z" fill="#0b1f18" />
        <path d="M228 58c10 12 10 32 0 44M250 42c20 22 20 54 0 76" fill="none" stroke="#ffc91f" strokeWidth="10" strokeLinecap="round" />
      </>
    ),
  },
};

export function CourseArt({ category }: { category: Category }) {
  const { background, shapes } = art[category];
  return (
    <svg
      aria-hidden
      viewBox="0 0 320 160"
      className="w-full rounded-md"
      style={{ background }}
    >
      {shapes}
    </svg>
  );
}
