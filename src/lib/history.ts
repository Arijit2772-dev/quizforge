import { QuizSchema, type Quiz } from "../../shared/schema";

export type HistoryEntry = { id: string; quiz: Quiz; createdAt: number; best?: number };
const KEY = "quizforge.history";
const MAX = 12;

export function loadHistory(storage: Storage = localStorage): HistoryEntry[] {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((e) => e && typeof e.id === "string" && QuizSchema.safeParse(e.quiz).success).slice(0, MAX);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[], storage: Storage = localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(entries.slice(0, MAX)));
  } catch {
    /* storage full or blocked */
  }
}

export function addToHistory(entries: HistoryEntry[], quiz: Quiz, now = Date.now()): HistoryEntry[] {
  return [{ id: `${now}-${Math.random().toString(36).slice(2, 7)}`, quiz, createdAt: now }, ...entries].slice(0, MAX);
}

export function recordScore(entries: HistoryEntry[], id: string, percent: number): HistoryEntry[] {
  return entries.map((e) => (e.id === id ? { ...e, best: Math.max(e.best ?? 0, percent) } : e));
}
