import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth-page";
import { getUser } from "@/lib/session";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function ConfirmPage({ searchParams }: PageProps<"/confirm">) {
  const { token } = await searchParams;
  const user = await getUser();
  return (
    <AuthPage>
      <div className="flex w-full max-w-sm flex-col gap-5">
        <h1>Confirm your email</h1>
        {!user ? (
          <>
            <p>Log in first, then open the link in our email again.</p>
            <Link href="/login" className="btn btn-primary min-h-12">
              Log in
            </Link>
          </>
        ) : user.emailConfirmed ? (
          <>
            <p className="wrap-anywhere">{user.email} is confirmed.</p>
            <Link href="/dashboard" className="btn btn-primary min-h-12">
              Continue
            </Link>
          </>
        ) : (
          <ConfirmForm token={typeof token === "string" ? token : ""} email={user.email} />
        )}
      </div>
    </AuthPage>
  );
}
