export function FormError({ message }: { message?: string }) {
  return (
    message && (
      <p
        role="alert"
        className="rounded-md border border-danger bg-danger/5 px-4 py-3 text-danger"
      >
        {message}
      </p>
    )
  );
}
