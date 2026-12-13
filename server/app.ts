import Anthropic from "@anthropic-ai/sdk";
import express, { type Request, type Response, type NextFunction } from "express";
import { GenerateRequestSchema } from "../shared/schema.js";
import { generateQuiz, QuizGenerationError, MODEL } from "../shared/generate.js";

type Generator = typeof generateQuiz;

// Small fixed-window rate limiter per IP: each call costs money, so cap it.
function rateLimit(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? "unknown";
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now > entry.reset) {
      hits.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    if (entry.count >= limit) {
      res.setHeader("Retry-After", Math.ceil((entry.reset - now) / 1000));
      return res.status(429).json({ error: "Too many quizzes. Try again in a minute." });
    }
    entry.count++;
    next();
  };
}

export function createApp(client: Anthropic, generate: Generator = generateQuiz) {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true, model: MODEL }));

  app.post("/api/quiz", rateLimit(10, 60_000), async (req, res) => {
    const parsed = GenerateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    }
    try {
      const quiz = await generate(client, parsed.data);
      res.json(quiz);
    } catch (err) {
      if (err instanceof QuizGenerationError) return res.status(err.status).json({ error: err.message });
      if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "The AI service is busy. Try again shortly." });
      if (err instanceof Anthropic.AuthenticationError) return res.status(500).json({ error: "Server is missing a valid API key." });
      if (err instanceof Anthropic.APIConnectionError) return res.status(503).json({ error: "Could not reach the AI service." });
      console.error(err);
      res.status(500).json({ error: "Something went wrong generating the quiz." });
    }
  });

  return app;
}
