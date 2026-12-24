import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { callApiAsUser, getUser } from "@/lib/session";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Instructor profile" };

export default async function ProfilePage() {
  const user = await getUser();
  if (!user) redirect("/login");

  let profile = { headline: "", bio: "", acceptedTerms: false };
  if (user.isInstructor) {
    const response = await callApiAsUser("/instructor/profile");
    if (!response.ok) throw new Error(`/instructor/profile returned ${response.status}`);
    profile = await response.json();
  }

  return (
    <ProfileForm isNew={!user.isInstructor} fullName={user.fullName} profile={profile} termsAccepted={profile.acceptedTerms} />
  );
}
