import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { DeleteButton } from "@/components/delete-button";
import { getClass } from "@/lib/classes";
import { getCourses } from "@/lib/courses";
import { deleteClass, removeInvite } from "../actions";
import { ClassForm } from "./class-form";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Class" };

export default async function ClassPage({ params }: PageProps<"/classes/[id]">) {
  const { id } = await params;
  const [classroom, courses] = await Promise.all([getClass(id), getCourses()]);

  return (
    <>
      <div className="bg-marker">
        <div className="page flex flex-col items-start gap-4">
          <Link href="/dashboard" className="font-semibold underline underline-offset-2">
            Dashboard
          </Link>
          <h1 className="text-4xl wrap-anywhere">{classroom.name}</h1>
        </div>
      </div>
      <div className="page grid items-start gap-10 lg:grid-cols-[1fr_20rem]">
        <section className="flex min-w-0 flex-col gap-6">
          <h2>Students</h2>
          <InviteForm classId={classroom.id} />
          {classroom.invites.length > 0 && (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {classroom.invites.map((invite) => (
                <li key={invite.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold wrap-anywhere">{invite.studentName ?? invite.email}</p>
                    <p className="text-sm wrap-anywhere text-muted">
                      {invite.studentName
                        ? `Joined, invited as ${invite.email}`
                        : invite.emailed
                          ? "Invite emailed, not joined yet"
                          : "Not emailed. Copy the link and send it to them."}
                    </p>
                  </div>
                  {!invite.studentName && (
                    <CopyButton text={invite.link} label={`Copy the invite link for ${invite.email}`} />
                  )}
                  <form action={removeInvite.bind(null, classroom.id, invite.id)}>
                    <button
                      aria-label={`Remove ${invite.studentName ?? invite.email}`}
                      className="btn px-3 text-danger hover:bg-danger/5"
                    >
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card flex flex-col gap-6">
          <h2 className="text-xl">Class settings</h2>
          <ClassForm classroom={classroom} courses={courses} />
          <DeleteButton
            label="Delete class"
            question="This deletes the class and its invites, and its students lose access to the courses. Your courses stay. You can't undo it."
            action={deleteClass.bind(null, classroom.id)}
          />
        </section>
      </div>
    </>
  );
}
