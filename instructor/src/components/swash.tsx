/** Text with a hand-drawn underline. */
export function Swash({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 200 14"
        preserveAspectRatio="none"
        className="absolute inset-x-0 -bottom-2 h-3 w-full text-coral"
      >
        <path
          d="M3 8C60 2 140 2 197 6M30 12c40-4 90-5 130-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
