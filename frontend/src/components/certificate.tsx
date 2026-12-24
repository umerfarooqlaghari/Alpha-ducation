export function Certificate({ name }: { name: string }) {
  return (
    <figure
      aria-label="Sample certificate"
      className="w-full max-w-md rounded-sm bg-white p-3 shadow-[0_18px_40px_-18px_rgb(8_68_93/0.45)]"
    >
      <div className="flex flex-col gap-8 border-2 border-brand p-6 sm:p-8">
        <p className="font-semibold text-brand">Certificate of completion</p>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Awarded to</p>
          <p className="text-3xl leading-tight font-bold wrap-anywhere">
            <span className="box-decoration-clone bg-linear-to-t from-marker from-35% to-transparent to-35% px-1">
              {name.trim() || "Your name"}
            </span>
          </p>
        </div>
        <p className="text-sm text-muted">
          for finishing every lesson and passing every quiz in your first course
        </p>
      </div>
    </figure>
  );
}
