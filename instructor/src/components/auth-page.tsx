import { CourseCover } from "./course-cover";

/** Log in and sign up: the form on the left, artwork on wide screens. `children` is the form. */
export function AuthPage({ children, art }: { children: React.ReactNode; art?: React.ReactNode }) {
  return (
    <div className="grid flex-1 bg-white md:grid-cols-2">
      <div className="flex justify-center px-4 py-10 sm:px-8 md:items-center">{children}</div>
      <div className="relative hidden min-h-[40rem] items-center justify-center p-10 md:flex">
        <CourseCover cover="tiles" className="absolute! inset-0" />
        {art && <div className="relative flex w-full justify-center">{art}</div>}
      </div>
    </div>
  );
}
