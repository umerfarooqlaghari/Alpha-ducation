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
};
