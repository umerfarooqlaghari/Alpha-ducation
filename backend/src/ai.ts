/** Where the API asks for something written by AI. Like EMAIL_HOST, it only exists inside the container. */
export const AI_HOST = "ai.internal";

const MODEL = "@cf/openai/gpt-oss-120b";

type Question = { instructions: string; material: string; schema: object; maxTokens: number; effort: "low" | "medium" };

/** Answers with JSON in the shape of `schema`. The API checks it again, because a model can get it wrong. */
export async function askAi(request: Request, ai: Ai): Promise<Response> {
  const { instructions, material, schema, maxTokens, effort } = (await request.json()) as Question;
  try {
    const answer = (await ai.run(MODEL as never, {
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: material },
      ],
      reasoning_effort: effort,
      max_tokens: maxTokens,
      response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
    } as never)) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const text = answer.choices?.[0]?.message?.content;
    if (!text) throw new Error(`No text, because: ${answer.choices?.[0]?.finish_reason}`);
    return Response.json(JSON.parse(text));
  } catch (error) {
    console.error("The AI didn't answer:", error);
    return Response.json({}, { status: 502 });
  }
}
