import type { Quiz } from "../../shared/schema";

export type QuizState = {
  quiz: Quiz;
  order: number[];          // indices into quiz.questions (lets "retry wrong" reuse the quiz)
  position: number;         // index into order
  answers: Record<number, number>; // question index -> chosen option
  finished: boolean;
};

export type QuizAction =
  | { type: "answer"; option: number }
  | { type: "next" }
  | { type: "prev" }
  | { type: "finish" }
  | { type: "retryWrong" }
  | { type: "restart" };

export function startQuiz(quiz: Quiz): QuizState {
  return { quiz, order: quiz.questions.map((_, i) => i), position: 0, answers: {}, finished: false };
}

export const currentIndex = (s: QuizState) => s.order[s.position];

export function score(s: QuizState) {
  const correct = s.order.filter((i) => s.answers[i] === s.quiz.questions[i].answerIndex).length;
  return { correct, total: s.order.length, percent: s.order.length ? Math.round((correct / s.order.length) * 100) : 0 };
}

export const wrongIndices = (s: QuizState) => s.order.filter((i) => s.answers[i] !== s.quiz.questions[i].answerIndex);

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  switch (a.type) {
    case "answer": {
      const i = currentIndex(s);
      if (s.finished || s.answers[i] !== undefined) return s; // answers lock once chosen
      if (a.option < 0 || a.option >= s.quiz.questions[i].options.length) return s;
      return { ...s, answers: { ...s.answers, [i]: a.option } };
    }
    case "next":
      if (s.answers[currentIndex(s)] === undefined) return s;
      if (s.position === s.order.length - 1) return { ...s, finished: true };
      return { ...s, position: s.position + 1 };
    case "prev":
      return s.position > 0 ? { ...s, position: s.position - 1 } : s;
    case "finish":
      return { ...s, finished: true };
    case "retryWrong": {
      const wrong = wrongIndices(s);
      if (!wrong.length) return s;
      const answers = { ...s.answers };
      wrong.forEach((i) => delete answers[i]);
      return { ...s, order: wrong, position: 0, answers, finished: false };
    }
    case "restart":
      return startQuiz(s.quiz);
  }
}
