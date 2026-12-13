import { useState, type FormEvent } from "react";
import { GenerateRequestSchema, type GenerateRequest } from "../../shared/schema";

type Props = {
  apiAvailable: boolean | null;
  loading: boolean;
  onSubmit: (req: GenerateRequest) => void;
  onCancel: () => void;
};

const MAX = 20000;

export function QuizForm({ apiAvailable, loading, onSubmit, onCancel }: Props) {
  const [mode, setMode] = useState<GenerateRequest["mode"]>("text");
  const [input, setInput] = useState("");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<GenerateRequest["difficulty"]>("mixed");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = GenerateRequestSchema.safeParse({ mode, input, count, difficulty });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setError(null);
    onSubmit(parsed.data);
  }

  const disabled = loading || apiAvailable === false;

  return (
    <form className="panel form" onSubmit={submit} aria-describedby={error ? "form-error" : undefined}>
      <div className="tabs" role="tablist" aria-label="Quiz source">
        {(["text", "topic"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className="tab" onClick={() => setMode(m)}>
            {m === "text" ? "From my notes" : "From a topic"}
          </button>
        ))}
      </div>

      {mode === "text" ? (
        <label className="field">
          <span>Paste notes, an article or a chapter</span>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, MAX))}
            rows={9}
            placeholder="Questions will only use facts from this text."
          />
          <small className={input.length > MAX * 0.9 ? "warn" : ""}>
            {input.length.toLocaleString()} / {MAX.toLocaleString()}
          </small>
        </label>
      ) : (
        <label className="field">
          <span>Topic</span>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. Binary search trees, the French Revolution" />
        </label>
      )}

      <div className="row">
        <label className="field">
          <span>Questions: {count}</span>
          <input type="range" min={3} max={15} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <label className="field">
          <span>Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as GenerateRequest["difficulty"])}>
            <option value="mixed">Mixed</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
      </div>

      {error && (
        <p id="form-error" className="error" role="alert">
          {error}
        </p>
      )}

      <div className="actions">
        {loading ? (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={disabled}>
          {loading ? "Writing your quiz…" : "Generate quiz"}
        </button>
      </div>
      {apiAvailable === false && (
        <p className="hint">This hosted demo has no AI server attached. Run it locally to generate quizzes, or try a demo quiz below.</p>
      )}
    </form>
  );
}
