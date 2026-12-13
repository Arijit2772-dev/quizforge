import type { GenerateRequest, Quiz } from "../../shared/schema";
import { ApiError, requestQuiz } from "./api";
import { buildOfflineQuiz } from "./offline";

/** Where a quiz is generated. Picked in this order of preference. */
export type Engine = "server" | "browser" | "offline";

const KEY_STORAGE = "quizforge.apiKey";

export function loadKey(): string {
  return sessionStorage.getItem(KEY_STORAGE) ?? localStorage.getItem(KEY_STORAGE) ?? "";
}

/** The key stays in this browser: sessionStorage by default, localStorage only if asked. */
export function saveKey(key: string, remember: boolean) {
  sessionStorage.removeItem(KEY_STORAGE);
  localStorage.removeItem(KEY_STORAGE);
  if (key) (remember ? localStorage : sessionStorage).setItem(KEY_STORAGE, key);
}

export function pickEngine(serverUp: boolean | null, apiKey: string): Engine {
  if (serverUp) return "server";
  if (apiKey) return "browser";
  return "offline";
}

export async function generate(engine: Engine, req: GenerateRequest, apiKey: string, signal: AbortSignal): Promise<Quiz> {
  if (engine === "server") return requestQuiz(req, signal);
  if (engine === "offline") {
    try {
      return buildOfflineQuiz(req);
    } catch (e) {
      throw new ApiError((e as Error).message);
    }
  }
  // Loaded on demand so the SDK is only downloaded by visitors who add a key.
  const [{ default: Anthropic }, { generateQuiz, describeError }] = await Promise.all([
    import("@anthropic-ai/sdk"),
    import("../../shared/generate"),
  ]);
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    return await generateQuiz(client, req, signal);
  } catch (e) {
    if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
    throw new ApiError(describeError(e));
  }
}
