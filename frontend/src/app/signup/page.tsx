import type { Metadata } from "next";
import { Suspense } from "react";
import { GoogleButton } from "@/components/google-button";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <SignupForm>
      <Suspense>
        <GoogleButton />
      </Suspense>
    </SignupForm>
  );
}
