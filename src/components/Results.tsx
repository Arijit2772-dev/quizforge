import { score, wrongIndices, type QuizAction, type QuizState } from "../lib/quizState";
import { ScoreRing } from "./ScoreRing";

type Props = { state: QuizState; dispatch: (a: QuizAction) => void; onExit: () => void };

export function Results({ state, dispatch, onExit }: Props) {
  const { correct, total, percent } = score(state);
  const wrong = wrongIndices(state);

  function download() {
    const blob = new Blob([JSON.stringify(state.quiz, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `${state.quiz.title.replace(/\W+/g, "-").toLowerCase()}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="panel results" aria-labelledby="results-title">
      <div className="results__top">
        <ScoreRing percent={percent} />
        <div>
          <h2 id="results-title">{state.quiz.title}</h2>
          <p>
            You got <strong>{correct}</strong> of {total} right.
          </p>
          <div className="actions actions--start">
            {wrong.length > 0 && (
              <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: "retryWrong" })}>
                Retry {wrong.length} wrong
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "restart" })}>
              Restart
            </button>
            <button type="button" className="btn btn--ghost" onClick={download}>
              Download JSON
            </button>
            <button type="button" className="btn btn--link" onClick={onExit}>
              New quiz
            </button>
          </div>
        </div>
      </div>

      <h3>Review</h3>
      <ol className="review">
        {state.order.map((i) => {
          const q = state.quiz.questions[i];
          const ok = state.answers[i] === q.answerIndex;
          return (
            <li key={i} className={ok ? "review--ok" : "review--bad"}>
              <p className="review__q">{q.question}</p>
              {!ok && state.answers[i] !== undefined && <p className="review__yours">Your answer: {q.options[state.answers[i]]}</p>}
              <p className="review__right">Answer: {q.options[q.answerIndex]}</p>
              <p className="review__why">{q.explanation}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
