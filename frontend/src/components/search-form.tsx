import Form from "next/form";

export function SearchForm({ defaultValue }: { defaultValue?: string }) {
  return (
    <Form
      action="/search"
      role="search"
      className="flex w-full max-w-md gap-2"
    >
      <input
        type="search"
        name="q"
        required
        defaultValue={defaultValue}
        aria-label="Search courses"
        placeholder="Search courses"
        className="input"
      />
      <button className="btn btn-primary">Search</button>
    </Form>
  );
}
