import { CourseCover } from "./course-cover";

export function Certificate({ name }: { name: string }) {
  return (
    <figure aria-label="Sample certificate" className="w-full max-w-md overflow-hidden rounded-sm bg-white">
      <CourseCover cover="stacks" className="h-20" />
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <p className="font-semibold text-brand">Certificate of completion</p>
        <div className="flex flex-col gap-2">
          <p className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">
            {name.trim() || "Your name"}
          </p>
          <p className="text-muted">
            finished every lesson and passed every quiz in their first course
          </p>
        </div>
      </div>
    </figure>
  );
}
