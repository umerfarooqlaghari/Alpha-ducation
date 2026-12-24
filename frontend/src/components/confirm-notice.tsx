import { getUser } from "@/lib/session";
import { SendConfirmation } from "./send-confirmation";

/** Under the header, until the person opens the link in our email. */
export async function ConfirmNotice() {
  const user = await getUser().catch(() => null);
  // An API that doesn't know about confirming yet leaves this out.
  if (user?.emailConfirmed !== false) return null;
  return (
    <section aria-label="Confirm your email" className="border-b border-line bg-sun/20 px-4 py-2.5 sm:px-8 xl:px-12">
      <SendConfirmation email={user.email} />
    </section>
  );
}
