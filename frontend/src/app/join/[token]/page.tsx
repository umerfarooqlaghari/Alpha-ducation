import type { Metadata } from "next";
import { callApi, getUser } from "@/lib/session";
import { continueTo } from "./actions";
import { JoinForm } from "./join-form";

export const metadata: Metadata = {
  title: "Join a class",
  // The link is a secret, so don't pass it on to other sites or search engines.
  referrer: "no-referrer",
  robots: { index: false },
};

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const response = await callApi(`/learning/invites/${encodeURIComponent(token)}`);
  if (response.status !== 404 && !response.ok) {
    throw new Error(`/learning/invites returned ${response.status}`);
  }
  const invite: { className: string; instructorName: string } | null = response.ok
    ? await response.json()
    : null;
  const user = invite && (await getUser());

  return (
    <div className="flex flex-1 justify-center bg-marker px-4 py-10 sm:items-center">
      <div className="card flex w-full max-w-md flex-col gap-6 self-start sm:self-auto sm:p-8">
        {!invite ? (
          <>
            <h1>This invite doesn&apos;t work</h1>
            <p className="text-muted">
              It may have been cancelled, or part of the link may be missing. Ask
              your instructor for a new one.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="wrap-anywhere">Join {invite.className}</h1>
              <p className="wrap-anywhere text-muted">
                {invite.instructorName} invited you to this class.
              </p>
            </div>
            {user ? (
              <>
                <JoinForm token={token} />
                <p className="text-sm wrap-anywhere text-muted">
                  You&apos;re logged in as {user.email}.
                </p>
              </>
            ) : (
              <div className="flex flex-col gap-3">
                <form action={continueTo.bind(null, "/signup", token)}>
                  <button className="btn btn-primary w-full">Sign up to join</button>
                </form>
                <form action={continueTo.bind(null, "/login", token)}>
                  <button className="btn btn-secondary w-full">I have an account</button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
