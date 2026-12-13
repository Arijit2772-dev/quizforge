import { useState, type FormEvent } from "react";
import { GenerateRequestSchema, type GenerateRequest } from "../../shared/schema";
import type { Engine } from "../lib/engine";

type Props = {
  engine: Engine;
  apiKey: string;
  loading: boolean;
  onSubmit: (req: GenerateRequest) => void;
  onCancel: () => void;
  onKeyChange: (key: string, remember: boolean) => void;
};

const SAMPLE = `Photosynthesis
Photosynthesis is the process by which green plants convert light energy into chemical energy. It takes place mainly in the chloroplasts of leaf cells, which contain the pigment chlorophyll. Chlorophyll absorbs red and blue light most strongly and reflects green light, which is why leaves look green. The light-dependent reactions happen in the thylakoid membranes and split water molecules, releasing oxygen as a by-product. These reactions produce ATP and NADPH, which carry energy to the next stage. The Calvin cycle takes place in the stroma and uses that energy to fix carbon dioxide into glucose. The enzyme RuBisCO captures carbon dioxide in the first step of the Calvin cycle and is thought to be the most abundant protein on Earth. Plants open small pores called stomata to take in carbon dioxide, but open stomata also let water escape through transpiration. In hot, dry climates, C4 plants such as maize and sugarcane concentrate carbon dioxide to reduce water loss. Roughly 6 molecules of carbon dioxide and 6 molecules of water are needed to make one molecule of glucose.`;

const MAX = 20000;

export function QuizForm({ engine, apiKey, loading, onSubmit, onCancel, onKeyChange }: Props) {
  const [mode, setMode] = useState<GenerateRequest["mode"]>("text");
  const [input, setInput] = useState("");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<GenerateRequest["difficulty"]>("mixed");
  const [error, setError] = useState<string | null>(null);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [remember, setRemember] = useState(false);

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

  const needsAi = engine === "offline" && mode === "topic";
  const disabled = loading || needsAi;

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
          <span className="field__foot">
            <button type="button" className="btn btn--link" onClick={() => setInput(SAMPLE)}>
              Use sample notes
            </button>
            <small className={input.length > MAX * 0.9 ? "warn" : ""}>
              {input.length.toLocaleString()} / {MAX.toLocaleString()}
            </small>
          </span>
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
      {engine === "offline" && (
        <p className="hint">
          {needsAi
            ? "Topic quizzes need Claude: add an API key below."
            : "Offline mode: without an API key, QuizForge builds fill-in-the-blank questions straight from your notes (no AI). Add a key below for Claude-written questions."}
        </p>
      )}
      {engine !== "server" && (
        <details className="keybox" open={needsAi || undefined}>
          <summary>{apiKey ? "Using Claude with your API key" : "Use Claude with your own API key"}</summary>
          <p className="hint">
            Your key is sent only to api.anthropic.com from this browser and kept in this tab
            {remember ? " and on this device" : ""}. It is never sent to any other server.
          </p>
          <div className="row">
            <label className="field">
              <span>Anthropic API key</span>
              <input type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value.trim())} />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember on this device
          </label>
          <div className="actions">
            {apiKey && (
              <button type="button" className="btn btn--ghost" onClick={() => { setKeyDraft(""); onKeyChange("", false); }}>
                Remove key
              </button>
            )}
            <button type="button" className="btn btn--ghost" disabled={!keyDraft || keyDraft === apiKey} onClick={() => onKeyChange(keyDraft, remember)}>
              Save key
            </button>
          </div>
        </details>
      )}
    </form>
  );
}
