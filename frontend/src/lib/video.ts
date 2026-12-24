/** The address that plays a YouTube or Vimeo link inside our page, or null for any other link. */
export function playerUrl(link: string): string | null {
  const url = URL.parse(link);
  if (!url) return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "youtube.com") {
    const id =
      host === "youtu.be"
        ? parts[0]
        : ["embed", "shorts", "live"].includes(parts[0])
          ? parts[1]
          : url.searchParams.get("v");
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?enablejsapi=1` : null;
  }
  if (host === "vimeo.com" && /^\d+$/.test(parts[0] ?? "")) {
    // Unlisted videos have a second, secret part that the player needs.
    const secret = /^\w+$/.test(parts[1] ?? "") ? `?h=${parts[1]}` : "";
    return `https://player.vimeo.com/video/${parts[0]}${secret}`;
  }
  return null;
}
