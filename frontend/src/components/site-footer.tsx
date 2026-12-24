import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-[110rem] px-4 py-8 sm:px-8 xl:px-12">
        <Logo className="h-8" />
      </div>
    </footer>
  );
}
