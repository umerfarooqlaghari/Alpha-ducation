export const categories = [
  "Design",
  "Development",
  "Data science",
  "Business",
  "Finance",
  "Marketing",
] as const;

export type Category = (typeof categories)[number];

export type Course = {
  title: string;
  instructor: string;
  category: Category;
  duration: string;
  lectures: number;
  price: string;
};

// shortcut: examples that show the layout, replace with the API's courses once they exist
export const sampleCourses: Course[] = [
  { title: "Python for data analysis, from the first line", category: "Data science", duration: "8 hr 15 min", lectures: 29, price: "$49" },
  { title: "Colour and type for product designers", category: "Design", duration: "5 hr 40 min", lectures: 22, price: "$39" },
  { title: "Leading a small team well", category: "Business", duration: "4 hr 10 min", lectures: 18, price: "$29" },
  { title: "Budgeting and personal net worth", category: "Finance", duration: "3 hr 30 min", lectures: 14, price: "Free" },
  { title: "Build and launch your first web app", category: "Development", duration: "11 hr 20 min", lectures: 41, price: "$59" },
  { title: "Launching a brand on a small budget", category: "Marketing", duration: "4 hr 45 min", lectures: 19, price: "$35" },
].map((course) => ({ ...course, instructor: "Instructor name" }) as Course);
