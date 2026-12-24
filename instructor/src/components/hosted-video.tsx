"use client";

import { useState, useTransition } from "react";

export type Player = { url: string | null; failed?: boolean };

/** Shows a video on Edlumio when someone asks for it, because each address only works for some hours. */
export function HostedVideo({ title, load }: { title: string; load: () => Promise<Player | null> }) {
  const [player, setPlayer] = useState<Player | null>();
  const [pending, start] = useTransition();

  if (player?.url) {
    return (
      <iframe
        src={player.url}
        title={title}
        allow="fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="aspect-video w-full rounded-lg bg-plum"
      />
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg bg-peach p-5">
      <p role="status">
        {player === undefined
          ? "This lecture has a video on Edlumio."
          : player === null
            ? "The video can't be loaded right now. Try again in a minute."
            : player.failed
              ? "Something is wrong with this video file. Remove it and upload another one."
              : "The video is still being prepared. This usually takes a few minutes."}
      </p>
      <button type="button" disabled={pending} onClick={() => start(async () => setPlayer(await load()))} className="btn btn-secondary">
        {pending ? "Loading…" : player === undefined ? "Watch it" : "Check again"}
      </button>
    </div>
  );
}
