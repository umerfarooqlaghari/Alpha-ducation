import "server-only";
import { load } from "@/lib/courses";

export type ClassSummary = {
  id: string;
  name: string;
  courseCount: number;
  studentCount: number;
};

export type Classroom = {
  id: string;
  name: string;
  courseIds: string[];
  invites: {
    id: string;
    email: string;
    emailed: boolean;
    /** Null until they join. */
    studentName: string | null;
    link: string;
  }[];
};

export const getClasses = () => load<ClassSummary[]>("/classes");
export const getClass = (id: string) =>
  load<Classroom>(`/classes/${encodeURIComponent(id)}`);
