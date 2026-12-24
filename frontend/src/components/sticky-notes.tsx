"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { addNote, changeNote, deleteNote } from "@/app/notes/actions";
import type { Note } from "@/lib/notes";
import { clock, noteColours } from "@/lib/note-colours";
import { Icon } from "./icons";
import { video } from "./lesson-video";

/** The student's notes on this lecture, in a panel that stays open while they read or watch. */
export function StickyNotes({
  courseId,
  lectureId,
  notes: saved,
}: {
  courseId: string;
  lectureId: string;
  /** Null when nobody is logged in. */
  notes: Note[] | null;
}) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(saved ?? []);
  const [editing, setEditing] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="notes"
        onClick={() => setOpen(!open)}
        className="btn btn-sun fixed right-4 bottom-4 z-20 rounded-full shadow-[0_6px_20px_rgb(59_24_48/0.25)] max-sm:size-14 max-sm:px-0 sm:right-6 sm:bottom-6"
      >
        <Icon name="note" />
        <span className="max-sm:sr-only">{notes.length ? `Notes (${notes.length})` : "Take a note"}</span>
      </button>
      {open && (
        <section
          id="notes"
          aria-label="Your notes"
          ref={panel}
          tabIndex={-1}
          className="fixed inset-x-0 bottom-0 z-30 outline-none flex max-h-[75dvh] animate-settle flex-col gap-4 overflow-y-auto rounded-t-2xl border border-line bg-white p-5 shadow-[0_12px_32px_rgb(59_24_48/0.22)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96 sm:rounded-2xl"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg">Your notes</h2>
            <button
              type="button"
              aria-label="Close notes"
              onClick={close}
              className="btn -m-2 size-11 px-0 hover:bg-blush"
            >
              <Icon name="close" />
            </button>
          </div>
          {!saved ? (
            <p>
              <Link href="/login" className="link">
                Log in
              </Link>{" "}
              to stick notes on lectures. Only you can see them.
            </p>
          ) : (
            <>
              <NoteForm
                label="New note"
                submit="Stick it"
                onSave={async (note) => {
                  const { id, error } = await addNote(courseId, lectureId, note);
                  if (id) setNotes((all) => [...all, { ...note, id }]);
                  return error;
                }}
              />
              <ul className="flex flex-col gap-3">
                {notes.map((note) =>
                  editing === note.id ? (
                    <li key={note.id}>
                      <NoteForm
                        label="Change your note"
                        submit="Save"
                        note={note}
                        onCancel={() => setEditing(null)}
                        onSave={async (changed) => {
                          const { error } = await changeNote(note.id, changed);
                          if (!error) {
                            setNotes((all) => all.map((n) => (n.id === note.id ? { ...n, ...changed } : n)));
                            setEditing(null);
                          }
                          return error;
                        }}
                      />
                    </li>
                  ) : (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onEdit={() => setEditing(note.id)}
                      onDelete={async () => {
                        const { error } = await deleteNote(note.id);
                        if (!error) {
                          setNotes((all) => all.filter((n) => n.id !== note.id));
                          // The button that had the focus is gone with its note.
                          panel.current?.focus();
                        }
                        return error;
                      }}
                    />
                  ),
                )}
              </ul>
              <Link href="/notes" className="link self-start">
                See all your notes
              </Link>
            </>
          )}
        </section>
      )}
    </>
  );
}

function NoteCard({ note, onEdit, onDelete }: { note: Note; onEdit: () => void; onDelete: () => Promise<string | undefined> }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <li className={`animate-settle rounded-lg p-4 ${noteColours[note.colour] ?? noteColours.yellow}`}>
      {note.videoSeconds !== null && (
        <button
          type="button"
          onClick={() => video.seek?.(note.videoSeconds!)}
          className="mb-1 min-h-8 cursor-pointer font-semibold text-brand-dark underline underline-offset-2"
        >
          At {clock(note.videoSeconds)}
        </button>
      )}
      <p className="whitespace-pre-line wrap-anywhere">{note.text}</p>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
      <div className="mt-2 flex gap-4 text-[0.9375rem] font-semibold">
        <button type="button" onClick={onEdit} className="min-h-8 cursor-pointer underline underline-offset-2">
          Edit
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setError(await onDelete()))}
          className="min-h-8 cursor-pointer underline underline-offset-2"
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
      </div>
    </li>
  );
}

function NoteForm({
  label,
  submit,
  note,
  onSave,
  onCancel,
}: {
  label: string;
  submit: string;
  note?: Note;
  onSave: (note: { text: string; colour: string; videoSeconds: number | null }) => Promise<string | undefined>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(note?.text ?? "");
  const [colour, setColour] = useState(note?.colour ?? "yellow");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  // The moment when they began to write, not when they finished.
  const [moment, setMoment] = useState(note?.videoSeconds ?? null);
  const id = note?.id ?? "new";

  return (
    <form
      className={`flex flex-col gap-3 rounded-lg p-4 transition-colors ${noteColours[colour]}`}
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const problem = await onSave({ text: text.trim(), colour, videoSeconds: moment });
          setError(problem);
          if (!problem && !note) {
            setText("");
            setMoment(null);
          }
        });
      }}
    >
      <label htmlFor={`note-${id}`} className="font-semibold">
        {label}
      </label>
      <textarea
        id={`note-${id}`}
        required
        autoFocus
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(event) => {
          if (!note && !text) setMoment(video.time && Math.floor(video.time));
          setText(event.target.value);
        }}
        className="input h-auto py-2 leading-normal"
      />
      {moment ? (
        <p className="text-[0.9375rem]">
          Pinned to {clock(moment)} in the video.{" "}
          <button type="button" onClick={() => setMoment(null)} className="cursor-pointer font-semibold underline underline-offset-2">
            Unpin
          </button>
        </p>
      ) : null}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <fieldset className="mr-auto flex">
          <legend className="sr-only">Colour</legend>
          {Object.keys(noteColours).map((name) => (
            <label key={name} className="flex size-9 cursor-pointer items-center justify-center">
              <input
                type="radio"
                name={`colour-${id}`}
                aria-label={name}
                checked={colour === name}
                onChange={() => setColour(name)}
                className="peer sr-only"
              />
              <span
                className={`size-6 rounded-full border-2 border-white ring-1 ring-[#98797f] peer-checked:ring-3 peer-checked:ring-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand ${noteColours[name]}`}
              />
            </label>
          ))}
        </fieldset>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-secondary px-4">
            Cancel
          </button>
        )}
        <button disabled={pending || !text.trim()} className="btn btn-primary px-4">
          {pending ? "Saving…" : submit}
        </button>
      </div>
    </form>
  );
}
