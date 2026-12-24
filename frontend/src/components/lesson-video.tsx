"use client";

import { useEffect, useRef } from "react";

/** What the open video can do for the notes beside it. There is one video on a page at most. */
export const video: { time: number | null; seek: ((seconds: number) => void) | null } = { time: null, seek: null };

type StreamPlayer = { currentTime: number; addEventListener(event: string, listener: () => void): void };

/** Plays a video from YouTube, Vimeo or Edlumio, and keeps track of where it is. */
export function LessonVideo({ src, title }: { src: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const player = frame.current!;
    const { origin } = new URL(src);
    const tell = (message: object) => player.contentWindow?.postMessage(JSON.stringify(message), origin);
    let stop = () => {};

    if (origin.endsWith(".cloudflarestream.com")) {
      const connect = () => {
        const stream = (window as unknown as { Stream(frame: HTMLIFrameElement): StreamPlayer }).Stream(player);
        stream.addEventListener("timeupdate", () => (video.time = stream.currentTime));
        video.seek = (seconds) => (stream.currentTime = seconds);
      };
      const script = document.createElement("script");
      script.src = "https://embed.cloudflarestream.com/embed/sdk.latest.js";
      script.onload = connect;
      document.head.append(script);
      stop = () => script.remove();
    } else {
      const isYouTube = origin.includes("youtube");
      const start = () =>
        tell(isYouTube ? { event: "listening", id: 1, channel: "widget" } : { method: "addEventListener", value: "timeupdate" });
      const listen = (event: MessageEvent) => {
        if (event.origin !== origin || event.source !== player.contentWindow) return;
        let message;
        try {
          message = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        } catch {
          return;
        }
        // Vimeo only listens once it's ready.
        if (message.event === "ready") start();
        const time = isYouTube ? message.info?.currentTime : message.data?.seconds;
        if (typeof time === "number") video.time = time;
      };
      video.seek = (seconds) =>
        tell(isYouTube ? { event: "command", func: "seekTo", args: [seconds, true] } : { method: "setCurrentTime", value: seconds });
      window.addEventListener("message", listen);
      player.addEventListener("load", start);
      start();
      stop = () => {
        window.removeEventListener("message", listen);
        player.removeEventListener("load", start);
      };
    }

    return () => {
      stop();
      video.time = video.seek = null;
    };
  }, [src]);

  return (
    <iframe
      ref={frame}
      src={src}
      title={title}
      allow="fullscreen; picture-in-picture; encrypted-media"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="mx-auto aspect-video max-h-[70vh] w-full"
    />
  );
}
