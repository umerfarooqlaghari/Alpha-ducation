import type { ComponentProps } from "react";

type Props = ComponentProps<"textarea"> & {
  name: string;
  label: string;
  hint?: string;
};

export function TextArea({ name, label, hint, ...textarea }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        className="input h-auto py-2"
        aria-describedby={hint ? `${name}-note` : undefined}
        {...textarea}
      />
      {hint && (
        <p id={`${name}-note`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
