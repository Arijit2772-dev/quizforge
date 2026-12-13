import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { QuizSchema, auditQuiz, type GenerateRequest, type Quiz } from "../shared/schema.js";

export const MODEL = "claude-opus-5-5";

const SYSTEM = `You write multiple-choice quizzes for students.
Rules:
- Every question has exactly four options, one of which is correct; distractors are plausible but clearly wrong to someone who knows the material.
- Do not prefix options with letters or numbers, and do not use "all of the above" or "none of the above".
- In text mode, base every question only on the provided source text and put a short supporting quote in sourceQuote. Never use outside facts.
- In topic mode, test core concepts a student should know; leave sourceQuote empty.
- Vary which position holds the correct answer.
- Keep explanations short and specific.`;

export class QuizGenerationError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

function userPrompt(req: GenerateRequest, feedback?: string[]): string {
  const level = req.difficulty === "mixed" ? "a mix of easy, medium and hard" : req.difficulty;
  const head =
    req.mode === "text"
      ? `Write ${req.count} questions at ${level} difficulty from this source text:\n\n<source>\n${req.input}\n</source>`
      : `Write ${req.count} questions at ${level} difficulty on this topic: ${req.input}`;
  return feedback?.length
    ? `${head}\n\nYour previous attempt had these problems; fix them:\n- ${feedback.join("\n- ")}`
    : head;
}

// Generates a quiz, validates it, and retries once with the problems fed back.
export async function generateQuiz(client: Anthropic, req: GenerateRequest): Promise<Quiz> {
  let feedback: string[] | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(QuizSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: userPrompt(req, feedback) }],
    });

    if (response.stop_reason === "refusal") {
      throw new QuizGenerationError("The model declined this request. Try different source text.", 422);
    }
    if (response.stop_reason === "max_tokens") {
      throw new QuizGenerationError("The quiz was too long to finish. Ask for fewer questions.", 422);
    }
    const quiz = response.parsed_output;
    if (!quiz) {
      feedback = ["the response did not match the required JSON schema"];
      continue;
    }
    const problems = auditQuiz(quiz, req.count);
    if (problems.length === 0) return quiz;
    feedback = problems;
  }
  throw new QuizGenerationError(`Could not produce a valid quiz: ${feedback?.join("; ")}`);
}
