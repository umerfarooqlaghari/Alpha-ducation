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
        className="btn -ml-3 self-start px-3 text-danger hover:bg-danger/5"
      >
        {label}
      </button>
      <div
        id="confirm-delete"
        popover="auto"
        role="dialog"
        aria-label={label}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-line bg-white p-6 text-ink shadow-[0_12px_32px_rgb(59_24_48/0.18)] backdrop:bg-plum/50 open:animate-settle"
      >
        <p>{question}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <form action={action}>
            <button className="btn bg-danger text-white hover:bg-[#7f1813]">{label}</button>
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
