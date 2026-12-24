import type { ComponentProps } from "react";

type Props = ComponentProps<"textarea"> & {
  name: string;
  label: string;
  hint?: string;
  error?: string;
};

export function TextArea({ name, label, hint, error, ...textarea }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        className="input h-auto py-2.5 leading-normal"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${name}-note` : undefined}
        {...textarea}
      />
      {(error || hint) && (
        <p
          id={`${name}-note`}
          role={error ? "alert" : undefined}
          className={`text-[0.9375rem] ${error ? "text-danger" : "text-muted"}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}
