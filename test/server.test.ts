// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import request from "supertest";
import { vi } from "vitest";
import { createApp } from "../server/app";
import { generateQuiz, QuizGenerationError } from "../shared/generate";
import { DEMO_QUIZZES } from "../src/lib/demo";

const quiz = DEMO_QUIZZES[0];
const body = { mode: "topic", input: "event loop", count: 5, difficulty: "mixed" };

// A fake client exposing only beta.messages.parse, returning canned responses in order.
function fakeClient(...responses: object[]) {
  const parse = vi.fn();
  responses.forEach((r) => parse.mockResolvedValueOnce(r));
  return { client: { beta: { messages: { parse } } } as unknown as Anthropic, parse };
}

describe("generateQuiz", () => {
  it("returns a valid quiz and asks for structured output with refusal fallbacks", async () => {
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: quiz });
    await expect(generateQuiz(client, body as never)).resolves.toEqual(quiz);
    const params = parse.mock.calls[0][0];
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.fallbacks).toBe("default");
    expect(params.output_config.format).toBeDefined();
  });

  it("retries once with the audit problems as feedback", async () => {
    const bad = { ...quiz, questions: quiz.questions.slice(0, 4) };
    const { client, parse } = fakeClient({ stop_reason: "end_turn", parsed_output: bad }, { stop_reason: "end_turn", parsed_output: quiz });
    await expect(generateQuiz(client, body as never)).resolves.toEqual(quiz);
    expect(parse).toHaveBeenCalledTimes(2);
    expect(parse.mock.calls[1][0].messages[0].content).toContain("expected 5 questions, got 4");
  });

  it("surfaces refusals as a 422", async () => {
    const { client } = fakeClient({ stop_reason: "refusal", parsed_output: null });
    await expect(generateQuiz(client, body as never)).rejects.toMatchObject({ status: 422 });
  });
});

describe("POST /api/quiz", () => {
  it("validates the request body", async () => {
    const app = createApp({} as Anthropic, vi.fn());
    const res = await request(app).post("/api/quiz").send({ mode: "topic", input: "", count: 5, difficulty: "easy" });
    expect(res.status).toBe(400);
  });

  it("returns the generated quiz", async () => {
    const app = createApp({} as Anthropic, vi.fn().mockResolvedValue(quiz));
    const res = await request(app).post("/api/quiz").send(body);
    expect(res.status).toBe(200);
    expect(res.body.title).toBe(quiz.title);
  });

  it("maps generation errors to their status", async () => {
    const app = createApp({} as Anthropic, vi.fn().mockRejectedValue(new QuizGenerationError("nope", 422)));
    const res = await request(app).post("/api/quiz").send(body);
    expect(res.status).toBe(422);
    expect(res.body.error).toBe("nope");
  });

  it("rate limits after 10 requests a minute", async () => {
    const app = createApp({} as Anthropic, vi.fn().mockResolvedValue(quiz));
    for (let i = 0; i < 10; i++) await request(app).post("/api/quiz").send(body);
    const res = await request(app).post("/api/quiz").send(body);
    expect(res.status).toBe(429);
  });
});
