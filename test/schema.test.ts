import { auditQuiz, GenerateRequestSchema, type Quiz } from "../shared/schema";

const q = (question: string, options = ["a", "b", "c", "d"], answerIndex = 0) => ({
  question, options, answerIndex, explanation: "x", difficulty: "easy" as const, sourceQuote: "",
});

describe("auditQuiz", () => {
  it("accepts a valid quiz", () => {
    expect(auditQuiz({ title: "t", questions: [q("one"), q("two")] }, 2)).toEqual([]);
  });
  it("flags wrong count, option count, bad index, duplicate options and questions", () => {
    const quiz: Quiz = { title: "t", questions: [q("same", ["a", "b", "c"]), q("Same", ["a", "A", "c", "d"], 7)] };
    const problems = auditQuiz(quiz, 3);
    expect(problems).toEqual(
      expect.arrayContaining([
        "expected 3 questions, got 2",
        "Q1: needs 4 options, has 3",
        "Q2: answerIndex out of range",
        "Q2: duplicate options",
        "Q2: duplicate question",
      ]),
    );
  });
});

describe("GenerateRequestSchema", () => {
  it("rejects empty input, too many questions and unknown fields", () => {
    expect(GenerateRequestSchema.safeParse({ mode: "text", input: " ", count: 5, difficulty: "easy" }).success).toBe(false);
    expect(GenerateRequestSchema.safeParse({ mode: "text", input: "notes here", count: 50, difficulty: "easy" }).success).toBe(false);
    expect(GenerateRequestSchema.safeParse({ mode: "topic", input: "DNS", count: 5, difficulty: "easy", model: "x" }).success).toBe(false);
  });
  it("trims input", () => {
    const r = GenerateRequestSchema.parse({ mode: "topic", input: "  DNS  ", count: 5, difficulty: "mixed" });
    expect(r.input).toBe("DNS");
  });
});
