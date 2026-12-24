import type { Metadata } from "next";
import { FormPage } from "@/components/form-page";
import { requireInstructor } from "@/lib/session";
import { CourseForm } from "../course-form";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  await requireInstructor();
  return (
    <FormPage title="New course" back={{ href: "/dashboard", label: "Your courses" }}>
      <CourseForm />
    </FormPage>
  );
}
