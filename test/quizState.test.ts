import { DEMO_QUIZZES } from "../src/lib/demo";
import { quizReducer, score, startQuiz, wrongIndices } from "../src/lib/quizState";

const quiz = DEMO_QUIZZES[1]; // flexbox, 5 questions

function play(choices: number[]) {
  let s = startQuiz(quiz);
  for (const c of choices) {
    s = quizReducer(s, { type: "answer", option: c });
    s = quizReducer(s, { type: "next" });
  }
  return s;
}

describe("quiz reducer", () => {
  it("scores a perfect run and finishes after the last question", () => {
    const s = play(quiz.questions.map((q) => q.answerIndex));
    expect(s.finished).toBe(true);
    expect(score(s)).toEqual({ correct: 5, total: 5, percent: 100 });
  });

  it("locks an answer once chosen and blocks next until answered", () => {
    let s = startQuiz(quiz);
    expect(quizReducer(s, { type: "next" })).toBe(s);
    s = quizReducer(s, { type: "answer", option: 2 });
    expect(quizReducer(s, { type: "answer", option: 0 }).answers[0]).toBe(2);
  });

  it("ignores out-of-range options", () => {
    const s = startQuiz(quiz);
    expect(quizReducer(s, { type: "answer", option: 9 })).toBe(s);
  });

  it("retries only the wrong questions", () => {
    const choices = quiz.questions.map((q, i) => (i % 2 === 0 ? q.answerIndex : (q.answerIndex + 1) % 4));
    let s = play(choices);
    const wrong = wrongIndices(s);
    expect(wrong).toEqual([1, 3]);
    s = quizReducer(s, { type: "retryWrong" });
    expect(s.order).toEqual([1, 3]);
    expect(s.finished).toBe(false);
    expect(s.answers[1]).toBeUndefined();
    expect(s.answers[0]).toBe(quiz.questions[0].answerIndex);
  });

  it("demo quizzes pass the same audit as generated ones", async () => {
    const { auditQuiz } = await import("../shared/schema");
    for (const d of DEMO_QUIZZES) expect(auditQuiz(d, d.questions.length)).toEqual([]);
  });
});
