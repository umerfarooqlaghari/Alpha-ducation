import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clock, noteColours } from "@/lib/note-colours";
import { getAllNotes, type ListedNote } from "@/lib/notes";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "My notes" };

export default async function NotesPage() {
  if (!(await getUser())) redirect("/login");
  const courses = Map.groupBy(await getAllNotes(), (note) => note.courseId);

  return (
    <div className="page flex flex-col gap-10 pb-16">
      <h1>My notes</h1>
      {courses.size === 0 && (
        <p className="max-w-xl rounded-xl bg-peach p-6">
          No notes yet. Open any lecture and press “Take a note”. With a video, the note remembers the moment you were at.
        </p>
      )}
      {[...courses].map(([id, notes]) => (
        <section key={id} className="flex flex-col gap-5">
          <h2 className="wrap-anywhere">{notes[0].courseTitle}</h2>
          <ul className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {notes.map((note) => (
              <li key={note.id} className={`flex flex-col gap-3 rounded-lg p-5 ${noteColours[note.colour] ?? noteColours.yellow}`}>
                <p className="whitespace-pre-line wrap-anywhere">{note.text}</p>
                <Link href={lectureHref(note)} className="self-start text-[0.9375rem] font-semibold wrap-anywhere text-brand-dark underline underline-offset-2">
                  {note.lectureTitle}
                  {note.videoSeconds !== null && ` at ${clock(note.videoSeconds)}`}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const lectureHref = (note: ListedNote) =>
  `${note.isOpen ? "" : "/learning"}/courses/${note.courseId}?lecture=${note.lectureId}`;
