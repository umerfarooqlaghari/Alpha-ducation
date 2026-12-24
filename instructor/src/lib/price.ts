import { INSTRUCTOR_SHARE } from "./terms";

const dollars = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

export const priceLabel = (cents: number) => (cents === 0 ? "Free" : `$${dollars(cents)}`);

/** What the price field shows. */
export const priceText = (cents: number) => (cents === 0 ? "0" : dollars(cents));

/** Null when it isn't a price that a course can have. The API checks it again. */
export function parsePrice(text: string): number | null {
  if (!/^\$?\d{1,4}(\.\d{1,2})?$/.test(text.trim())) return null;
  const cents = Math.round(Number(text.trim().replace("$", "")) * 100);
  return cents === 0 || (cents >= 500 && cents <= 50_000) ? cents : null;
}

export const shareLabel = (cents: number) => `$${((cents * INSTRUCTOR_SHARE) / 10_000).toFixed(2)}`;
