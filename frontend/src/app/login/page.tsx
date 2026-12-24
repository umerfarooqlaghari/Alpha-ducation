import type { Metadata } from "next";
import { Suspense } from "react";
import { GoogleButton } from "@/components/google-button";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <div className="flex flex-1 justify-center bg-marker px-4 py-10 sm:items-center">
      <LoginForm
        error={
          error === "google"
            ? "Google sign-in didn't work. Try again, or log in with your email."
            : undefined
        }
      >
        <Suspense>
          <GoogleButton />
        </Suspense>
      </LoginForm>
    </div>
  );
}
