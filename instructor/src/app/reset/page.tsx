import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPage({ searchParams }: PageProps<"/reset">) {
  const { token } = await searchParams;
  return (
    <AuthPage>
      <ResetForm token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}
