import Form from "next/form";
import { Icon } from "./icons";

export function SearchForm({ defaultValue }: { defaultValue?: string }) {
  return (
    <Form action="/search" role="search" className="relative w-full">
      <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-muted" />
      <input
        type="search"
        name="q"
        required
        defaultValue={defaultValue}
        aria-label="Search courses"
        placeholder="Search courses"
        className="input pl-10"
      />
    </Form>
  );
}
