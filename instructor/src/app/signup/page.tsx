import type { Metadata } from "next";
import { Suspense } from "react";
import { ProviderButtons } from "@/components/provider-buttons";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <SignupForm>
      <Suspense>
        <ProviderButtons />
      </Suspense>
    </SignupForm>
  );
}
