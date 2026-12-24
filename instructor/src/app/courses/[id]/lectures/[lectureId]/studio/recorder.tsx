"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { FormError } from "@/components/form-error";
import { Icon } from "@/components/icons";
import type { Slide } from "@/lib/courses";
import { finishVideo, startVideo } from "../../../../actions";
import { draw, HEIGHT, type Scene, WIDTH } from "./draw";

const FRAMES = 25;
/** With the bit rates below, 20 minutes stay under the 200 MB that one upload can have. */
const MOST_SECONDS = 20 * 60;
const MOST_BYTES = 200_000_000;
const TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

const scenes: { name: Scene; label: string; hint: string }[] = [
  { name: "slides", label: "Slides and me", hint: "Your slides, with your camera in the corner." },
  { name: "screen", label: "Screen and me", hint: "Any window or your whole screen, with your camera in the corner." },
  { name: "camera", label: "Just me", hint: "Your camera fills the picture." },
];

type Step = "off" | "ready" | "counting" | "recording" | "paused" | "done";

/** Records the camera, slides or screen in the browser, and sends the video to the lecture. */
export function Recorder({ courseId, lectureId, slides, script }: { courseId: string; lectureId: string; slides: Slide[]; script: string }) {
  const [step, setStep] = useState<Step>("off");
  const [scene, setScene] = useState<Scene>("slides");
  const [slide, setSlide] = useState(0);
  const [count, setCount] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string>();
  const [file, setFile] = useState<{ blob: Blob; url: string }>();
  const [starting, start] = useTransition();

  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLVideoElement>(null);
  const media = useRef<{ streams: MediaStream[]; recorder?: MediaRecorder; ticker?: Worker }>({ streams: [] });
  // The drawing runs outside React, so it reads the newest choices from here.
  const picture = useRef({ scene, slide: slides[slide] });
  useEffect(() => {
    picture.current = { scene, slide: slides[slide] };
  });

  const turnOff = useCallback(() => {
    const { streams, ticker, recorder } = media.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    for (const stream of streams) for (const track of stream.getTracks()) track.stop();
    ticker?.terminate();
    media.current = { streams: [] };
  }, []);
  useEffect(() => turnOff, [turnOff]);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  const isLive = step === "recording" || step === "paused";

  // A recording that isn't uploaded yet exists only in this tab.
  useEffect(() => {
    if (!isLive && step !== "done") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [isLive, step]);

  useEffect(() => {
    if (step !== "recording") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [step]);
  useEffect(() => {
    if (seconds >= MOST_SECONDS) media.current.recorder?.stop();
  }, [seconds]);

  useEffect(() => {
    if (step !== "counting") return;
    const timer = setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      media.current.recorder!.start(1000);
      setSeconds(0);
      setStep("recording");
    }, 1000);
    return () => clearTimeout(timer);
  }, [step, count]);

  const turnSlide = useCallback((by: number) => setSlide((s) => Math.min(Math.max(s + by, 0), Math.max(slides.length - 1, 0))), [slides.length]);
  useEffect(() => {
    if (step === "off" || step === "done" || scene !== "slides") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, textarea")) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") turnSlide(1);
      if (event.key === "ArrowLeft" || event.key === "PageUp") turnSlide(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [step, scene, turnSlide]);

  const turnOn = () =>
    start(async () => {
      setError(undefined);
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setError("This browser can't record. Use Chrome, Edge, Firefox or Safari on a computer, or upload a file.");
        return;
      }
      try {
        const own = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        media.current.streams.push(own);
        camera.current!.srcObject = own;
        await camera.current!.play();
        if (scene === "screen") {
          const shared = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: FRAMES } });
          media.current.streams.push(shared);
          screen.current!.srcObject = shared;
          await screen.current!.play();
          // The browser's own "Stop sharing" button ends the recording too.
          shared.getVideoTracks()[0].addEventListener("ended", () => {
            if (media.current.recorder?.state === "recording" || media.current.recorder?.state === "paused") media.current.recorder.stop();
            else {
              turnOff();
              setStep("off");
            }
          });
        }

        const output = canvas.current!.captureStream(FRAMES);
        for (const track of own.getAudioTracks()) output.addTrack(track);
        const recorder = new MediaRecorder(output, {
          mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
          videoBitsPerSecond: 1_000_000,
          audioBitsPerSecond: 64_000,
        });
        const parts: Blob[] = [];
        recorder.ondataavailable = ({ data }) => parts.push(data);
        recorder.onstop = () => {
          const blob = new Blob(parts, { type: recorder.mimeType.split(";")[0] });
          if (blob.size > 0) {
            setFile({ blob, url: URL.createObjectURL(blob) });
            setStep("done");
          }
          turnOff();
        };

        const ticker = new Worker("/ticker.js");
        ticker.onmessage = () => {
          if (canvas.current) draw(canvas.current, { ...picture.current, screen: screen.current, camera: camera.current });
        };
        ticker.postMessage(1000 / FRAMES);
        Object.assign(media.current, { recorder, ticker });
        setSlide(0);
        setStep("ready");
      } catch (problem) {
        turnOff();
        setError(
          (problem as Error).name === "NotAllowedError"
            ? "The browser didn't allow it. Allow the camera, microphone and screen in the address bar, then try again."
            : (problem as Error).name === "NotFoundError"
              ? "We can't find a camera and microphone on this device."
              : "The camera can't be used right now. Close other programs that use it, then try again.",
        );
      }
    });

  const again = () => {
    setFile(undefined);
    setSeconds(0);
    setStep("off");
  };

  return (
    <>
      <h2>Record</h2>
      {step === "off" && (
        <>
          <fieldset className="grid gap-3 sm:grid-cols-3">
            <legend className="sr-only">What to show</legend>
            {scenes.map(({ name, label, hint }) => (
              <label key={name} className="flex cursor-pointer flex-col gap-1 rounded-xl border border-line bg-white p-4 transition-colors hover:border-[#a98b90] has-checked:border-brand has-checked:bg-blush has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="scene" checked={scene === name} onChange={() => setScene(name)} className="size-4 accent-brand outline-none" />
                  {label}
                </span>
                <span className="text-[0.9375rem] text-muted">{hint}</span>
              </label>
            ))}
          </fieldset>
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" disabled={starting} onClick={turnOn} className="btn btn-primary min-h-12 px-7">
              {starting ? "Turning on…" : "Turn on the camera"}
            </button>
            <p className="text-muted">Up to {MOST_SECONDS / 60} minutes. Short videos teach better.</p>
          </div>
        </>
      )}

      {/* The camera and screen play out of sight, and the canvas shows them together. */}
      <video ref={camera} muted playsInline aria-hidden className="pointer-events-none fixed size-px opacity-0" />
      <video ref={screen} muted playsInline aria-hidden className="pointer-events-none fixed size-px opacity-0" />

      <div className={step === "off" || step === "done" ? "hidden" : "flex flex-col gap-4"}>
        <div className="relative overflow-hidden rounded-xl bg-plum">
          <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label="What your video shows" className="aspect-video w-full" />
          {step === "counting" && (
            <p role="status" className="absolute inset-0 flex items-center justify-center bg-plum/60 text-8xl font-bold text-white">
              {count}
            </p>
          )}
          {isLive && (
            <p className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-plum/85 px-3 py-1 font-semibold text-white tabular-nums">
              <span className={`size-2.5 rounded-full ${step === "paused" ? "bg-sun" : "bg-[#ff5a5a]"}`} />
              {step === "paused" ? "Paused " : ""}
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {step === "ready" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setCount(3);
                  setStep("counting");
                }}
                className="btn btn-primary min-h-12 px-7"
              >
                Start recording
              </button>
              <button
                type="button"
                onClick={() => {
                  turnOff();
                  setStep("off");
                }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </>
          )}
          {isLive && (
            <>
              <button type="button" onClick={() => media.current.recorder?.stop()} className="btn btn-primary min-h-12 px-7">
                Finish
              </button>
              <button
                type="button"
                onClick={() => {
                  const { recorder } = media.current;
                  if (step === "paused") recorder?.resume();
                  else recorder?.pause();
                  setStep(step === "paused" ? "recording" : "paused");
                }}
                className="btn btn-secondary"
              >
                {step === "paused" ? "Go on" : "Pause"}
              </button>
            </>
          )}
          {scene === "slides" && slides.length > 1 && (
            <div className="ml-auto flex items-center gap-1">
              <button type="button" aria-label="Previous slide" disabled={slide === 0} onClick={() => turnSlide(-1)} className="btn btn-secondary size-11 px-0">
                <Icon name="back" />
              </button>
              <span className="min-w-14 text-center tabular-nums">
                {slide + 1} of {slides.length}
              </span>
              <button type="button" aria-label="Next slide" disabled={slide === slides.length - 1} onClick={() => turnSlide(1)} className="btn btn-secondary size-11 px-0">
                <Icon name="next" />
              </button>
            </div>
          )}
        </div>
        {scene === "slides" && slides.length === 0 && (
          <p className="text-muted">You have no slides yet, so the picture is empty. Add some, or choose “Just me”.</p>
        )}
        {script.trim() && <Prompter script={script} running={step === "recording"} />}
      </div>

      {step === "done" && file && (
        <>
          <video src={file.url} controls playsInline className="aspect-video w-full rounded-xl bg-plum" />
          <Upload courseId={courseId} lectureId={lectureId} blob={file.blob} label="Use this video" onAgain={again} />
        </>
      )}
      {step === "off" && <FilePicker courseId={courseId} lectureId={lectureId} />}
    </>
  );
}

/** The script in large letters. It moves up by itself while recording, at the pace that the speaker sets. */
function Prompter({ script, running }: { script: string; running: boolean }) {
  const [pace, setPace] = useState(130);
  const box = useRef<HTMLDivElement>(null);
  const words = script.split(/\s+/).filter(Boolean).length;

  useEffect(() => {
    if (!running) return;
    const element = box.current!;
    let last = performance.now();
    let position = element.scrollTop;
    let frame = requestAnimationFrame(function move(now) {
      // Someone who scrolls by hand goes on from there.
      if (Math.abs(element.scrollTop - position) > 2) position = element.scrollTop;
      position += (((now - last) / 60_000) * pace * (element.scrollHeight - element.clientHeight)) / words;
      last = now;
      element.scrollTop = position;
      frame = requestAnimationFrame(move);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, pace, words]);

  return (
    <div className="flex flex-col gap-2">
      <div ref={box} tabIndex={0} role="region" aria-label="Your script" className="h-52 overflow-y-auto rounded-xl bg-plum p-5 text-2xl leading-relaxed font-medium whitespace-pre-line text-white">
        {script}
        <div aria-hidden className="h-32" />
      </div>
      <label className="flex items-center gap-3 text-[0.9375rem]">
        Script speed
        <input type="range" min={80} max={200} step={10} value={pace} onChange={(event) => setPace(Number(event.target.value))} className="w-40 accent-brand" />
      </label>
    </div>
  );
}

function FilePicker({ courseId, lectureId }: { courseId: string; lectureId: string }) {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-col items-start gap-3 border-t border-line pt-5">
      <label htmlFor="file" className="font-semibold">
        Or upload a video file
      </label>
      <input
        id="file"
        type="file"
        accept="video/*"
        aria-describedby="file-note"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          const isTooLarge = chosen && chosen.size > MOST_BYTES;
          setError(isTooLarge ? "This file is larger than 200 MB. Make it smaller, or put it on YouTube or Vimeo and use the link." : undefined);
          setFile(isTooLarge ? undefined : chosen);
        }}
        className="max-w-full file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-[#d9c8c6] file:bg-white file:px-4 file:font-semibold"
      />
      <p id="file-note" className="text-[0.9375rem] text-muted">
        Up to 200 MB and 30 minutes.
      </p>
      <FormError message={error} />
      {file && <Upload key={file.name + file.size} courseId={courseId} lectureId={lectureId} blob={file} label="Upload it" />}
    </div>
  );
}

function Upload({
  courseId,
  lectureId,
  blob,
  label,
  onAgain,
}: {
  courseId: string;
  lectureId: string;
  blob: Blob;
  label: string;
  onAgain?: () => void;
}) {
  const [part, setPart] = useState<number>();
  const [error, setError] = useState<string>();

  async function upload() {
    setError(undefined);
    setPart(0);
    const { uploadUrl, error } = await startVideo(courseId, lectureId);
    if (!uploadUrl) {
      setError(error);
      setPart(undefined);
      return;
    }
    const arrived = await new Promise<boolean>((resolve) => {
      // Fetch can't say how far an upload is.
      const request = new XMLHttpRequest();
      request.upload.onprogress = ({ loaded, total }) => setPart(loaded / total);
      request.onload = () => resolve(request.status >= 200 && request.status < 300);
      request.onerror = () => resolve(false);
      request.open("POST", uploadUrl);
      const form = new FormData();
      form.append("file", blob, blob.type.includes("mp4") ? "video.mp4" : "video.webm");
      request.send(form);
    });
    const problem = arrived ? (await finishVideo(courseId, lectureId))?.error : "The upload stopped. Check your internet, then try again.";
    if (problem) {
      setError(problem);
      setPart(undefined);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <FormError message={error} />
      {part === undefined ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={upload} className="btn btn-primary">
            {label}
          </button>
          {onAgain && (
            <button type="button" onClick={onAgain} className="btn btn-secondary">
              Record again
            </button>
          )}
        </div>
      ) : (
        <label className="flex flex-col gap-2 font-semibold">
          {part < 1 ? `Uploading, ${Math.round(part * 100)}%` : "Almost done…"}
          <progress value={part} max={1} className="h-2.5 w-full accent-brand" />
        </label>
      )}
    </div>
  );
}
