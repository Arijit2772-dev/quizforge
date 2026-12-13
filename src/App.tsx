import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { GenerateRequest, Quiz } from "../shared/schema";
import { QuizForm } from "./components/QuizForm";
import { QuizPlayer } from "./components/QuizPlayer";
import { Results } from "./components/Results";
import { ApiError, isApiAvailable } from "./lib/api";
import { generate as runEngine, loadKey, pickEngine, saveKey } from "./lib/engine";
import { DEMO_QUIZZES } from "./lib/demo";
import { addToHistory, loadHistory, recordScore, saveHistory, type HistoryEntry } from "./lib/history";
import { quizReducer, score, startQuiz, type QuizAction, type QuizState } from "./lib/quizState";

type Session = { id: string | null; state: QuizState } | null;

function sessionReducer(s: Session, a: QuizAction | { type: "load"; id: string | null; quiz: Quiz } | { type: "exit" }): Session {
  if (a.type === "load") return { id: a.id, state: startQuiz(a.quiz) };
  if (a.type === "exit") return null;
  return s ? { ...s, state: quizReducer(s.state, a) } : s;
}

export default function App() {
  const [session, dispatch] = useReducer(sessionReducer, null);
  const [apiAvailable, setApiAvailable] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const abortRef = useRef<AbortController | null>(null);
  const [apiKey, setApiKey] = useState(() => loadKey());
  const engine = pickEngine(apiAvailable, apiKey);

  useEffect(() => {
    const ctrl = new AbortController();
    isApiAvailable(ctrl.signal).then(setApiAvailable);
    return () => ctrl.abort();
  }, []);

  useEffect(() => saveHistory(history), [history]);

  // Record the best score when a quiz from history is finished.
  const finished = session?.state.finished;
  useEffect(() => {
    if (session?.id && finished) {
      const { percent } = score(session.state);
      setHistory((h) => recordScore(h, session.id!, percent));
    }
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  async function generate(req: GenerateRequest) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const quiz = await runEngine(engine, req, apiKey, ctrl.signal);
      const next = addToHistory(history, quiz);
      setHistory(next);
      dispatch({ type: "load", id: next[0].id, quiz });
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const playerDispatch = useCallback((a: QuizAction) => dispatch(a), []);
  const exit = useCallback(() => dispatch({ type: "exit" }), []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="container topbar__inner">
          <span className="brand">
            <span className="brand__mark" aria-hidden="true">Q</span> QuizForge
          </span>
          <span className={`status status--${engine === "offline" ? "off" : "on"}`}>
            {apiAvailable === null ? "Checking server…" : engine === "server" ? "AI server connected" : engine === "browser" ? "Claude · your key" : "Offline mode"}
          </span>
        </div>
      </header>

      <main className="container main">
        {!session ? (
          <>
            <section className="intro">
              <h1>Turn your notes into a quiz</h1>
              <p>Paste study material or name a topic. Claude writes multiple-choice questions grounded in your text, each checked before you see it. No key? An offline generator still builds a quiz from your notes.</p>
            </section>
            <QuizForm
              engine={engine}
              apiKey={apiKey}
              loading={loading}
              onSubmit={generate}
              onCancel={() => abortRef.current?.abort()}
              onKeyChange={(key, remember) => {
                saveKey(key, remember);
                setApiKey(key);
              }}
            />
            {loading && <div className="skeleton" aria-hidden="true"><span /><span /><span /></div>}
            {error && <p className="error" role="alert">{error}</p>}

            <section className="panel">
              <h2 className="h3">Try a demo quiz</h2>
              <ul className="chips">
                {DEMO_QUIZZES.map((q) => (
                  <li key={q.title}>
                    <button type="button" className="chip" onClick={() => dispatch({ type: "load", id: null, quiz: q })}>
                      {q.title} · {q.questions.length} Qs
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {history.length > 0 && (
              <section className="panel">
                <div className="row row--between">
                  <h2 className="h3">Your recent quizzes</h2>
                  <button type="button" className="btn btn--link" onClick={() => setHistory([])}>
                    Clear
                  </button>
                </div>
                <ul className="history">
                  {history.map((h) => (
                    <li key={h.id}>
                      <button type="button" className="history__item" onClick={() => dispatch({ type: "load", id: h.id, quiz: h.quiz })}>
                        <span>{h.quiz.title}</span>
                        <small>
                          {h.quiz.questions.length} Qs · {new Date(h.createdAt).toLocaleDateString()}
                          {h.best !== undefined ? ` · best ${h.best}%` : ""}
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : session.state.finished ? (
          <Results state={session.state} dispatch={playerDispatch} onExit={exit} />
        ) : (
          <QuizPlayer state={session.state} dispatch={playerDispatch} onExit={exit} />
        )}
      </main>
      <footer className="footer container">Built with React, TypeScript and the Claude API.</footer>
    </div>
  );
}
