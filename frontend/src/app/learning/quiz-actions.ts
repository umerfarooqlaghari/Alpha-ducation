"use server";

import { send } from "@/lib/send";

export type Quiz = { id: string; questions: { question: string; options: string[] }[] };
export type QuizResult = { score: number; results: { answer: number; explanation: string }[] };

export async function makeQuiz(courseId: string, lectureId: string): Promise<{ data?: Quiz; error?: string }> {
  return send<Quiz>(
    "POST",
    `/quizzes/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}`,
    undefined,
    // Writing the questions takes the AI a while.
    { seconds: 85 },
  );
}

export async function answerQuiz(id: string, answers: number[]): Promise<{ data?: QuizResult; error?: string }> {
  return send<QuizResult>("POST", `/quizzes/${encodeURIComponent(id)}/answers`, { answers });
}
