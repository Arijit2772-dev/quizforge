import { z } from "zod";

// One schema, used three times: Claude's structured output format, server-side
// validation, and the client's types. If the model drifts, parsing fails loudly.
export const QuestionSchema = z.object({
  question: z.string().describe("The question stem, one or two sentences"),
  options: z.array(z.string()).describe("Exactly four answer options, no letter prefixes"),
  answerIndex: z.number().int().describe("Index (0-3) of the correct option"),
  explanation: z.string().describe("Why the correct answer is right, in one or two sentences"),
  difficulty: z.enum(["easy", "medium", "hard"]),
  sourceQuote: z.string().describe("Short quote from the source text this question is based on, or empty for topic mode"),
});

export const QuizSchema = z.object({
  title: z.string(),
  questions: z.array(QuestionSchema),
});

export type Question = z.infer<typeof QuestionSchema>;
export type Quiz = z.infer<typeof QuizSchema>;

export const GenerateRequestSchema = z
  .object({
    mode: z.enum(["text", "topic"]),
    input: z.string().trim().min(3, "Add some text or a topic").max(20000, "Keep the source under 20,000 characters"),
    count: z.number().int().min(3).max(15),
    difficulty: z.enum(["easy", "medium", "hard", "mixed"]),
  })
  .strict();

export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

// Checks the model can't express in JSON Schema: four distinct options, a valid
// answer index, no duplicate questions. Returns a list of problems (empty = ok).
export function auditQuiz(quiz: Quiz, expectedCount: number): string[] {
  const problems: string[] = [];
  if (quiz.questions.length !== expectedCount) {
    problems.push(`expected ${expectedCount} questions, got ${quiz.questions.length}`);
  }
  const seen = new Set<string>();
  quiz.questions.forEach((q, i) => {
    const n = i + 1;
    if (q.options.length !== 4) problems.push(`Q${n}: needs 4 options, has ${q.options.length}`);
    if (q.answerIndex < 0 || q.answerIndex >= q.options.length) problems.push(`Q${n}: answerIndex out of range`);
    const opts = q.options.map((o) => o.trim().toLowerCase());
    if (new Set(opts).size !== opts.length) problems.push(`Q${n}: duplicate options`);
    const key = q.question.trim().toLowerCase();
    if (seen.has(key)) problems.push(`Q${n}: duplicate question`);
    seen.add(key);
  });
  return problems;
}
