/** Asks before deleting. `action` is a server action. */
export function DeleteButton({
  label,
  question,
  action,
}: {
  label: string;
  question: string;
  action: () => Promise<void>;
}) {
  return (
    <>
      <button
        type="button"
        popoverTarget="confirm-delete"
        className="btn border border-danger text-danger hover:bg-danger/5"
      >
        {label}
      </button>
      <div
        id="confirm-delete"
        popover="auto"
        role="dialog"
        aria-label={label}
        className="card m-auto w-[calc(100%-2rem)] max-w-sm text-ink shadow-lg backdrop:bg-ink/50"
      >
        <p>{question}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <form action={action}>
            <button className="btn bg-danger text-white hover:bg-[#8c1d18]">{label}</button>
          </form>
          <button
            type="button"
            popoverTarget="confirm-delete"
            popoverTargetAction="hide"
            className="btn btn-secondary"
          >
            Keep it
          </button>
        </div>
      </div>
    </>
  );
}
