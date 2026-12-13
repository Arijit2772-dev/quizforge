import { auditQuiz, type GenerateRequest, type Question, type Quiz } from "../../shared/schema";

/**
 * Offline quiz builder (no AI): turns notes into fill-in-the-blank questions.
 * 1. split the notes into sentences;
 * 2. find key terms: numbers, capitalised names and frequent content words;
 * 3. blank one key term per sentence and take distractors of the same kind
 *    (number / name / word) from elsewhere in the notes.
 * Deterministic for the same notes, so results are reproducible and testable.
 */

type Kind = "number" | "name" | "phrase" | "word";
interface Term {
  text: string;
  kind: Kind;
  freq: number;
}

const STOP = new Set(
  ("about above after again against because before being below between both could does doing during each " +
    "few from further have having here itself just more most other over same should some such than that their " +
    "theirs them then there these they this those through under until very were what when where which while " +
    "whom will with would your also into only uses used using make makes made many much must within without " +
    "however therefore since another every where whose often usually called known").split(" "),
);

/** Short lines without end punctuation are headings, not sentences. */
const isHeading = (line: string) => !/[.!?:]["')]?$/.test(line) && line.split(/\s+/).length <= 10;

export function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !isHeading(l))
    .join(" ")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter((s) => {
      const words = s.split(" ").length;
      return words >= 6 && words <= 45;
    });
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (t: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(t)}(?=$|[^\\p{L}\\p{N}])`, "u");

/** Key terms found in the whole text, with how often each appears. */
export function extractTerms(text: string): Term[] {
  const terms = new Map<string, Term>();
  const add = (raw: string, kind: Kind) => {
    const t = raw.trim().replace(/[,;:]$/, "");
    if (t.length < 2) return;
    const key = t.toLowerCase();
    const cur = terms.get(key);
    if (cur) cur.freq++;
    else terms.set(key, { text: t, kind, freq: 1 });
  };
  for (const m of text.matchAll(/\b\d{1,4}(?:[.,]\d+)?(?:\s?%|\s?(?:ms|kb|mb|gb|km|kg|years?))?/gi)) add(m[0], "number");
  for (const s of splitSentences(text)) {
    // Capitalised words or runs of them, skipping the sentence's first word.
    const words = s.split(" ");
    for (let i = 1; i < words.length; i++) {
      let j = i;
      while (j < words.length && /^[A-Z][\p{L}\p{N}-]+[,;:]?$/u.test(words[j])) j++;
      if (j > i) {
        add(words.slice(i, j).join(" ").replace(/[,;:]$/, ""), "name");
        i = j;
      }
    }
  }
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/\b[a-z][a-z-]{5,}\b/g)) if (!STOP.has(m[0]) && shape(m[0]) !== "ly") add(m[0], "word");
  // Two-word terms that recur ("carbon dioxide", "receive window") are better answers than either word.
  const pairs = new Map<string, number>();
  for (const m of lower.matchAll(/(?=\b([a-z]{4,}) ([a-z]{4,})\b)/g))
    if (!STOP.has(m[1]) && !STOP.has(m[2])) pairs.set(`${m[1]} ${m[2]}`, (pairs.get(`${m[1]} ${m[2]}`) ?? 0) + 1);
  for (const [p, n] of pairs) if (n >= 2) for (let i = 0; i < n; i++) add(p, "phrase");
  return [...terms.values()];
}

/** Rough word form, so a distractor fits the blank grammatically. */
export function shape(w: string): string {
  const last = w.split(" ").pop()!;
  if (last.endsWith("ly")) return "ly";
  if (last.endsWith("ing")) return "ing";
  if (last.endsWith("ed")) return "ed";
  if (last.endsWith("s") && !last.endsWith("ss") && !last.endsWith("is")) return "plural";
  return "base";
}

/** Words worth blanking: recurring key words or long, specific ones. */
const blankable = (t: Term) => t.kind !== "word" || t.freq >= 2 || t.text.length >= 9;
const weight = (t: Term) =>
  ({ number: 3, name: 2.5, phrase: 2.5, word: 1 })[t.kind] + Math.min(t.freq, 4) * 0.5;

export function buildOfflineQuiz(req: GenerateRequest): Quiz {
  if (req.mode !== "text") throw new Error("The offline generator needs notes; topic mode needs Claude.");
  const sentences = splitSentences(req.input);
  const terms = extractTerms(req.input);
  const rand = rng(hash(req.input) ^ req.count);
  const questions: Question[] = [];
  const usedAnswers = new Set<string>();
  const phrases = terms.filter((t) => t.kind === "phrase").map((t) => t.text.toLowerCase());

  // Visit sentences in a spread-out order so questions cover the whole text.
  const order = sentences.map((s, i) => ({ s, i, r: rand() })).sort((a, b) => a.r - b.r);
  for (const { s } of order) {
    if (questions.length >= req.count) break;
    const inSentence = terms
      .filter((t) => wordRe(t.text).test(s) && !usedAnswers.has(t.text.toLowerCase()))
      // An answer that appears twice in the sentence would give itself away.
      .filter((t) => s.toLowerCase().split(t.text.toLowerCase()).length === 2)
      .filter((t) => t.text.length / s.length < 0.4 && blankable(t))
      // Don't blank half of a recurring two-word term ("carbon" in "carbon dioxide").
      .filter((t) => t.kind !== "word" || !phrases.some((p) => p.includes(t.text.toLowerCase()) && s.toLowerCase().includes(p)))
      .sort((a, b) => weight(b) - weight(a));
    for (const answer of inSentence) {
      const pool = terms
        .filter((t) => t.kind === answer.kind && t.text.toLowerCase() !== answer.text.toLowerCase() && !wordRe(t.text).test(s))
        .filter((t) => answer.kind === "number" || answer.kind === "name" || shape(t.text) === shape(answer.text))
        .filter((t) => !t.text.toLowerCase().includes(answer.text.toLowerCase()) && !answer.text.toLowerCase().includes(t.text.toLowerCase()))
        .sort((a, b) => Math.abs(a.text.length - answer.text.length) - Math.abs(b.text.length - answer.text.length) || weight(b) - weight(a));
      const distractors: string[] = [];
      for (const t of pool) {
        if (distractors.length === 3) break;
        if (!distractors.some((d) => d.toLowerCase() === t.text.toLowerCase())) distractors.push(t.text);
      }
      if (answer.kind === "number") {
        // Not enough other numbers in the notes: use nearby plausible values.
        const n = parseFloat(answer.text.replace(",", "."));
        const unit = answer.text.replace(/^[\d.,\s]+/, "");
        // Years get nearby years; other numbers get scaled values.
        const isYear = Number.isInteger(n) && n >= 1500 && n <= 2100 && !unit;
        if (isYear)
          for (const d of [-3, 2, -7, 5, 10, -1]) {
            if (distractors.length === 3) break;
            const cand = String(n + d);
            if (!distractors.includes(cand)) distractors.push(cand);
          }
        for (const k of [2, 0.5, 1.5, 3, 0.25, 10]) {
          if (distractors.length === 3 || !Number.isFinite(n)) break;
          const v = Number.isInteger(n) ? Math.round(n * k) : +(n * k).toFixed(2);
          const cand = `${v}${unit ? (answer.text.includes(" ") ? " " : "") + unit : ""}`;
          if (v !== n && !distractors.includes(cand) && cand !== answer.text) distractors.push(cand);
        }
      }
      if (distractors.length < 3) continue;
      const options = [...distractors, answer.text];
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      const stem = s.replace(wordRe(answer.text), (_m, pre: string) => `${pre}_____`);
      questions.push({
        question: `Fill in the blank: ${stem}`,
        options,
        answerIndex: options.indexOf(answer.text),
        explanation: `The missing ${answer.kind === "number" ? "value" : "term"} is "${answer.text}", taken from this sentence in your notes.`,
        difficulty: answer.kind === "word" || answer.kind === "phrase" ? "medium" : answer.freq > 1 ? "easy" : "hard",
        sourceQuote: s,
      });
      usedAnswers.add(answer.text.toLowerCase());
      break;
    }
  }

  if (questions.length < 3)
    throw new Error("These notes are too short for the offline generator. Paste a few more full sentences, or add an API key to use Claude.");
  const firstLine = req.input.trim().split("\n")[0].replace(/^#+\s*/, "");
  const title = firstLine.length <= 60 && firstLine.split(" ").length <= 8 ? firstLine : `${splitSentences(req.input)[0]?.split(" ").slice(0, 5).join(" ") ?? "Your notes"}…`;
  const quiz: Quiz = { title: `${title} (offline)`, questions };
  const problems = auditQuiz(quiz, questions.length);
  if (problems.length) throw new Error(`Offline generator produced an invalid quiz: ${problems.join("; ")}`);
  return quiz;
}
