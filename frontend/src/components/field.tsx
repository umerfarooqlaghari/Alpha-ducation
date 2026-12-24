import type { ComponentProps } from "react";

type Props = ComponentProps<"input"> & {
  name: string;
  label: string;
  hint?: string;
  error?: string;
};

export function Field({ name, label, hint, error, ...input }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${name}-note` : undefined}
        {...input}
      />
      {(error || hint) && (
        <p
          id={`${name}-note`}
          role={error ? "alert" : undefined}
          className={`text-sm ${error ? "text-danger" : "text-muted"}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}
