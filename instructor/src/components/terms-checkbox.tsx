import { INSTRUCTOR_SHARE, TERMS_VERSION } from "@/lib/terms";

/** Sends the version of the terms that this page linked to. */
export function TermsCheckbox() {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        name="acceptedTerms"
        value={TERMS_VERSION}
        required
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-brand"
      />
      <span>
        I accept the{" "}
        <a href="/terms" target="_blank" className="link">
          instructor terms
        </a>
        . I only upload material that I made or have the right to sell, and I get {INSTRUCTOR_SHARE}% of each sale after
        tax, card fees and refunds.
      </span>
    </label>
  );
}
