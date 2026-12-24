const paths = {
  back: "m12 4-6 6 6 6",
  up: "M10 16V4M5 9l5-5 5 5",
  down: "M10 4v12M5 11l5 5 5-5",
  plus: "M10 4v12M4 10h12",
  close: "m5 5 10 10M15 5 5 15",
  note: "M4 4h12v8l-4 4H4zM16 12h-4v4M7 8h6M7 11h2",
  search: "M14.500 9a5.500 5.500 0 1 1-11 0 5.500 5.500 0 0 1 11 0zM13 13l4 4",
} as const;

export function Icon({ name, className = "size-5" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
