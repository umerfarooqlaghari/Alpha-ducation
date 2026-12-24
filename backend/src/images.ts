import sources from "./image-sources.json";

const TYPES: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

const LARGEST = 20 * 1024 * 1024;
/** Lessons are never shown wider than this, even on sharp screens. */
const WIDTH = 1600;
const SMALL_ENOUGH = 80 * 1024;

/** Where the picture comes from the first time. Only the library's own sources are allowed, so nobody can use this as a proxy. */
export function originOf(path: string): string | null {
  if (path.includes("..") || path.includes("\\") || !sources.some((source) => path.startsWith(source))) return null;
  if (path.startsWith("gh/")) return `https://raw.githubusercontent.com/${path.slice(3)}`;
  if (path.startsWith("hf/")) return `https://huggingface.co/${path.slice(3)}`;
  return null;
}

export type ImageServices = { COURSE_FILES: R2Bucket; IMAGES: ImagesBinding };

/** A smaller copy of a large photo or screenshot, or null when it can't be made. */
async function shrink(body: ArrayBuffer, type: string, images: ImagesBinding): Promise<ArrayBuffer | null> {
  if (body.byteLength <= SMALL_ENOUGH || !/png|jpeg/.test(type)) return null;
  try {
    const result = await images
      .input(new Response(body).body!)
      .transform({ width: WIDTH, fit: "scale-down" })
      .output({ format: "image/webp", quality: 82 });
    const smaller = await result.response().arrayBuffer();
    return smaller.byteLength < body.byteLength ? smaller : null;
  } catch (error) {
    console.error("Shrinking a picture failed:", error);
    return null;
  }
}

/**
 * Serves the course pictures. A picture is shrunk and copied to our own bucket the first time someone asks for it,
 * and Cloudflare's nearest data centre keeps a copy after that.
 */
export async function serveImage(request: Request, { COURSE_FILES: bucket, IMAGES: images }: ImageServices, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });

  let path: string;
  try {
    path = decodeURIComponent(new URL(request.url).pathname.slice(1));
  } catch {
    return new Response("Not found", { status: 404 });
  }
  let type = TYPES[path.split(".").pop()?.toLowerCase() ?? ""];
  const origin = originOf(path);
  if (!type || !origin) return new Response("Not found", { status: 404 });

  // Without the query, so that adding one can't fill the cache with copies.
  const key = new Request(new URL(encodeURI(`/${path}`), request.url));
  const cached = await caches.default.match(key);
  if (cached) return cached;

  let body: ArrayBuffer;
  const stored = await bucket.get(`library/${path}`);
  if (stored) {
    body = await stored.arrayBuffer();
    type = stored.httpMetadata?.contentType ?? type;
  } else {
    const response = await fetch(origin.split("/").map((part, i) => (i > 2 ? encodeURIComponent(part) : part)).join("/"));
    if (!response.ok || Number(response.headers.get("Content-Length")) > LARGEST) {
      return new Response("Not found", { status: response.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } });
    }
    body = await response.arrayBuffer();
    // A stand-in that Git keeps for large files, not the picture itself.
    if (body.byteLength > LARGEST || new TextDecoder().decode(body.slice(0, 30)).startsWith("version https://git-lfs")) {
      return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const smaller = await shrink(body, type, images);
    if (smaller) {
      body = smaller;
      type = "image/webp";
    }
    ctx.waitUntil(bucket.put(`library/${path}`, body, { httpMetadata: { contentType: type } }));
  }

  const answer = new Response(body, {
    headers: {
      "Content-Type": type,
      // The address holds the version, so a picture never changes under it.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // SVG files can hold scripts. This stops them when one is opened by itself.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
  ctx.waitUntil(caches.default.put(key, answer.clone()));
  return answer;
}
