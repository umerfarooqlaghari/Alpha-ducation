import type { ComponentProps, ReactNode } from "react";

type Props = ComponentProps<"input"> & {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  /** A button that sits inside the box, on the right. */
  action?: ReactNode;
};

export function Field({ name, label, hint, error, action, ...input }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          className={`input ${action ? "pr-20" : ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${name}-note` : undefined}
          {...input}
        />
        {action}
      </div>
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
