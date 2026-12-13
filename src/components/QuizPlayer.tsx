import { useEffect } from "react";
import { currentIndex, type QuizAction, type QuizState } from "../lib/quizState";

type Props = { state: QuizState; dispatch: (a: QuizAction) => void; onExit: () => void };

export function QuizPlayer({ state, dispatch, onExit }: Props) {
  const index = currentIndex(state);
  const q = state.quiz.questions[index];
  const chosen = state.answers[index];
  const answered = chosen !== undefined;
  const isLast = state.position === state.order.length - 1;

  // Keyboard: 1-4 pick an option, Enter / → next, ← previous.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      // A focused button already handles Enter as a click; don't advance twice.
      if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) dispatch({ type: "answer", option: n - 1 });
      else if (e.key === "Enter" || e.key === "ArrowRight") dispatch({ type: "next" });
      else if (e.key === "ArrowLeft") dispatch({ type: "prev" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, q.options.length]);

  const progress = ((state.position + (answered ? 1 : 0)) / state.order.length) * 100;

  return (
    <section className="panel player" aria-labelledby="q-text">
      <header className="player__head">
        <button type="button" className="btn btn--link" onClick={onExit}>
          ← New quiz
        </button>
        <span className="player__count">
          Question {state.position + 1} of {state.order.length}
        </span>
        <span className={`pill pill--${q.difficulty}`}>{q.difficulty}</span>
      </header>
      <div className="progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${progress}%` }} />
      </div>

      <h2 id="q-text" className="player__question">
        {q.question}
      </h2>

      <ol className="options">
        {q.options.map((opt, i) => {
          const status = !answered ? "" : i === q.answerIndex ? "is-correct" : i === chosen ? "is-wrong" : "is-dim";
          return (
            <li key={i}>
              <button
                type="button"
                className={`option ${status}`}
                onClick={() => dispatch({ type: "answer", option: i })}
                disabled={answered}
                aria-pressed={chosen === i}
              >
                <kbd>{i + 1}</kbd>
                <span>{opt}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite">
        {answered && (
          <div className={`feedback ${chosen === q.answerIndex ? "feedback--good" : "feedback--bad"}`}>
            <strong>{chosen === q.answerIndex ? "Correct." : "Not quite."}</strong> {q.explanation}
            {q.sourceQuote && <blockquote>“{q.sourceQuote}”</blockquote>}
          </div>
        )}
      </div>

      <footer className="actions">
        <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "prev" })} disabled={state.position === 0}>
          Previous
        </button>
        <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: "next" })} disabled={!answered}>
          {isLast ? "See results" : "Next"}
        </button>
      </footer>
      <p className="hint">Tip: press 1–4 to answer and Enter to continue.</p>
    </section>
  );
}
