/** The names are the API's. */
export const noteColours: Record<string, string> = {
  yellow: "bg-[#ffe9ad]",
  orange: "bg-[#ffd8bf]",
  pink: "bg-[#fbd3dc]",
  green: "bg-[#d3ecd9]",
};

/** Seconds as people read them, such as 2:31. */
export function clock(seconds: number) {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60];
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`;
}
