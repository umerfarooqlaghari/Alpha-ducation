import type { Metadata } from "next";
import { FormPage } from "@/components/form-page";
import { requireInstructor } from "@/lib/session";
import { NewClassForm } from "./new-class-form";

export const metadata: Metadata = { title: "New class" };

export default async function NewClassPage() {
  await requireInstructor();
  return (
    <FormPage title="New class" back={{ href: "/dashboard", label: "Dashboard" }}>
      <NewClassForm />
    </FormPage>
  );
}
