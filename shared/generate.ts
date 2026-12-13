import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { QuizSchema, auditQuiz, type GenerateRequest, type Quiz } from "./schema.js";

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
// Shared by the Express server and the in-browser mode (visitor's own API key).
export async function generateQuiz(client: Anthropic, req: GenerateRequest, signal?: AbortSignal): Promise<Quiz> {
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
    }, { signal });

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

/** Plain-language message for an error from generateQuiz or the SDK. */
export function describeError(err: unknown): string {
  if (err instanceof QuizGenerationError) return err.message;
  if (err instanceof Anthropic.AuthenticationError) return "That API key was rejected. Check it and try again.";
  if (err instanceof Anthropic.PermissionDeniedError) return "This API key is not allowed to use the model.";
  if (err instanceof Anthropic.RateLimitError) return "Rate limit reached. Wait a minute and try again.";
  if (err instanceof Anthropic.APIConnectionError) return "Could not reach the Claude API. Check your connection.";
  if (err instanceof Anthropic.APIError) return `Claude API error (${err.status ?? "unknown"}). Try again.`;
  return "Something went wrong while writing the quiz.";
}
