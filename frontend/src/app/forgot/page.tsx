import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPage() {
  return (
    <AuthPage>
      <ForgotForm />
    </AuthPage>
  );
}
