import type { Metadata } from "next";
import { FormPage } from "@/components/form-page";
import { requireInstructor } from "@/lib/session";
import { Designer } from "./designer";

export const metadata: Metadata = { title: "Plan a course with AI" };

export default async function DesignPage() {
  await requireInstructor();
  return (
    <FormPage title="Plan a course with AI" back={{ href: "/dashboard", label: "Your courses" }}>
      <Designer />
    </FormPage>
  );
}
