import type { Slide } from "@/lib/courses";

export const WIDTH = 1280;
export const HEIGHT = 720;

export type Scene = "slides" | "screen" | "camera";

/** Draws one picture of the video: the slide or the shared screen, with the camera in the corner. */
export function draw(
  canvas: HTMLCanvasElement,
  { scene, slide, screen, camera }: { scene: Scene; slide?: Slide; screen: HTMLVideoElement | null; camera: HTMLVideoElement | null },
) {
  const context = canvas.getContext("2d", { alpha: false })!;
  const face = camera && camera.videoWidth > 0 ? camera : null;

  if (scene === "camera") {
    context.fillStyle = "#3b1830";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    if (face) cover(context, face, 0, 0, WIDTH, HEIGHT);
    return;
  }

  if (scene === "screen") {
    context.fillStyle = "#3b1830";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    if (screen && screen.videoWidth > 0) {
      const scale = Math.min(WIDTH / screen.videoWidth, HEIGHT / screen.videoHeight);
      const [w, h] = [screen.videoWidth * scale, screen.videoHeight * scale];
      context.drawImage(screen, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
    }
  } else {
    drawSlide(context, slide, getComputedStyle(canvas).fontFamily);
  }

  if (!face) return;
  const [size, margin] = [scene === "screen" ? 170 : 230, 34];
  const [x, y] = [WIDTH - margin - size, HEIGHT - margin - size];
  context.save();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  context.clip();
  cover(context, face, x, y, size, size);
  context.restore();
  context.lineWidth = 6;
  context.strokeStyle = "#ffb84d";
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  context.stroke();
}

/** Fills the box with the middle of the picture. */
function cover(context: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
  const [sw, sh] = [w / scale, h / scale];
  context.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, x, y, w, h);
}

function drawSlide(context: CanvasRenderingContext2D, slide: Slide | undefined, font: string) {
  context.fillStyle = "#fbf8f7";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#a51a45";
  context.fillRect(0, 0, 18, HEIGHT);
  if (!slide) return;

  context.textBaseline = "top";
  context.fillStyle = "#2c1722";
  context.font = `700 58px ${font}`;
  let y = 80;
  for (const line of wrap(context, slide.title, 1080)) {
    context.fillText(line, 84, y);
    y += 70;
  }

  // Long lists get smaller letters, so that they still fit.
  let size = 38;
  let lines: { text: string; first: boolean }[];
  do {
    context.font = `500 ${size}px ${font}`;
    lines = slide.points.flatMap((point) => wrap(context, point, 860).map((text, i) => ({ text, first: i === 0 })));
    size -= 2;
  } while (size > 20 && y + 40 + lines.length * size * 1.35 + slide.points.length * size * 0.5 > HEIGHT - 50);
  size += 2;

  y += 40;
  for (const [i, { text, first }] of lines.entries()) {
    if (first && i > 0) y += size * 0.5;
    if (first) {
      context.fillStyle = "#ff7a45";
      context.fillRect(88, y + size * 0.32, size * 0.36, size * 0.36);
    }
    context.fillStyle = "#2c1722";
    context.fillText(text, 132, y);
    y += size * 1.35;
  }
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && context.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return line ? [...lines, line] : lines;
}
