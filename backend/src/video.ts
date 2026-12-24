/** Where the API manages the videos on Cloudflare Stream. Like EMAIL_HOST, it only exists inside the container. */
export const VIDEO_HOST = "video.internal";

type Task =
  | { do: "upload"; creator: string; maxSeconds: number; sites: string[] }
  | { do: "status"; id: string }
  | { do: "player"; id: string; hours: number }
  | { do: "transcript"; id: string }
  | { do: "delete"; ids: string[] };

export async function handleVideo(request: Request, stream: StreamBinding): Promise<Response> {
  const task = (await request.json()) as Task;
  try {
    switch (task.do) {
      case "upload": {
        const { id, uploadURL } = await stream.createDirectUpload({
          maxDurationSeconds: task.maxSeconds,
          creator: task.creator,
          // Nobody can watch without a token from us, and only on our sites.
          requireSignedURLs: true,
          allowedOrigins: task.sites,
        });
        return Response.json({ id, uploadUrl: uploadURL });
      }
      case "status": {
        const video = await stream.video(task.id).details();
        if (video.readyToStream && (await stream.video(task.id).captions.list()).length === 0) {
          await stream.video(task.id).captions.generate("en").catch((error) => console.warn("No captions:", error));
        }
        return Response.json({ state: video.readyToStream ? "ready" : video.status.state, seconds: Math.round(video.duration) });
      }
      case "player": {
        const video = await stream.video(task.id).details();
        if (!video.readyToStream) return Response.json({ url: null });
        const token = await stream.video(task.id).generateToken({ expiresAt: new Date(Date.now() + task.hours * 3_600_000) });
        return Response.json({ url: `https://customer-${video.customerCode}.cloudflarestream.com/${token}/iframe` });
      }
      case "transcript": {
        const captions = (await stream.video(task.id).captions.list()).filter((c) => c.status !== "error" && c.status !== "inprogress");
        if (captions.length === 0) return Response.json({ text: null });
        const file = await new Response(await stream.video(task.id).captions.get(captions[0].language)).text();
        return Response.json({ text: spokenText(file) });
      }
      case "delete": {
        for (const id of task.ids) {
          await stream.video(id).delete().catch((error) => console.warn("A video wasn't deleted:", id, error));
        }
        return Response.json({});
      }
    }
  } catch (error) {
    console.error(`Stream refused "${task.do}":`, error);
    return Response.json({}, { status: 502 });
  }
}

/** The words of a WebVTT file, without its times. */
export const spokenText = (file: string) =>
  file
    .split(/\r?\n/)
    .filter((line) => line.trim() && !/^(WEBVTT|NOTE|STYLE|\d+$)/.test(line) && !line.includes("-->"))
    .map((line) => line.replace(/<[^>]*>/g, "").trim())
    .join(" ");
