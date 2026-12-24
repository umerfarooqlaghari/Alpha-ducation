"use server";

import { redirect } from "next/navigation";
import { send, text } from "@/lib/send";

const classPath = (classId: string) => `/classes/${encodeURIComponent(classId)}`;

export type ClassState = { name: string; error?: string };
export type InviteState = { emails: string; error?: string };

export async function createClass(_: ClassState, form: FormData): Promise<ClassState> {
  const name = text(form, "name");
  const { id, error } = await send("POST", "/classes", { name });
  if (error) return { name, error };
  redirect(classPath(id!));
}

export async function saveClass(
  classId: string,
  _: ClassState,
  form: FormData,
): Promise<ClassState> {
  const name = text(form, "name");
  const { error } = await send("PUT", classPath(classId), {
    name,
    courseIds: form.getAll("courseIds"),
  });
  if (error) return { name, error };
  redirect(classPath(classId));
}

export async function deleteClass(classId: string) {
  const { error } = await send("DELETE", classPath(classId));
  if (error) throw new Error(error);
  redirect("/dashboard");
}

export async function invite(
  classId: string,
  _: InviteState,
  form: FormData,
): Promise<InviteState> {
  const typed = text(form, "emails");
  const emails = typed.split(/[\s,;]+/).filter(Boolean);
  if (emails.length === 0) return { emails: typed, error: "Enter at least one email address." };
  if (emails.length > 50) return { emails: typed, error: "Invite up to 50 people at a time." };

  const { error } = await send("POST", `${classPath(classId)}/invites`, { emails });
  if (error) return { emails: typed, error };
  redirect(classPath(classId));
}

export async function removeInvite(classId: string, inviteId: string) {
  const { error } = await send(
    "DELETE",
    `${classPath(classId)}/invites/${encodeURIComponent(inviteId)}`,
  );
  if (error) throw new Error(error);
  redirect(classPath(classId));
}
