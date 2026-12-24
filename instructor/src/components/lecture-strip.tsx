type Content = { videoUrl: string | null; isHosted: boolean; notes: string };

/** One segment for each lecture, coloured by what is in it. */
export function LectureStrip({ lectures }: { lectures: (Content & { id: string })[] }) {
  if (lectures.length === 0) return null;
  const empty = lectures.filter((l) => !l.videoUrl && !l.isHosted && !l.notes).length;

  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex gap-[3px]">
        {lectures.map((l, i) => (
          <span
            key={l.id}
            className={`h-2 min-w-0 flex-1 animate-grow rounded-[2px] transition-colors duration-400 ${
              l.videoUrl || l.isHosted ? "bg-brand" : l.notes ? "bg-[#f2a3a9]" : "bg-[#ebdcda]"
            }`}
            style={{ animationDelay: `${i * 18}ms` }}
          />
        ))}
      </div>
      <p className="text-[0.9375rem] text-[#5f4551]">
        {lectures.length === 1 ? "1 lecture. " : `${lectures.length} lectures. `}
        {empty === 0
          ? "All have a video or notes."
          : `${empty} still ${empty === 1 ? "needs" : "need"} a video or notes.`}
      </p>
    </div>
  );
}
