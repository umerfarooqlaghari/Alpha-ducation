export const categories = [
  "Design",
  "Development",
  "Data science",
  "Business",
  "Finance",
  "Marketing",
] as const;

export type Category = (typeof categories)[number];

export type CourseSummary = {
  id: string;
  title: string;
  description: string;
  category: Category;
  provider: string;
  lectureCount: number;
  /** In US cents. 0 is free. */
  priceCents: number;
};

export const priceLabel = (cents: number) =>
  cents ? `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}` : "Free";
