import { QuizSchema, type GenerateRequest, type Quiz } from "../../shared/schema";

export class ApiError extends Error {}

export async function isApiAvailable(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch("/api/health", { signal });
    return res.ok && (res.headers.get("content-type") ?? "").includes("json");
  } catch {
    return false;
  }
}

export async function requestQuiz(body: GenerateRequest, signal?: AbortSignal): Promise<Quiz> {
  let res: Response;
  try {
    res = await fetch("/api/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("Could not reach the QuizForge server.");
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`;
    throw new ApiError(message);
  }
  // Validate again on the client: never trust a payload just because it came from our server.
  const parsed = QuizSchema.safeParse(data);
  if (!parsed.success) throw new ApiError("The server sent a quiz in an unexpected format.");
  return parsed.data;
}
