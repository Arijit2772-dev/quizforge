import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import App from "../src/App";
import { DEMO_QUIZZES } from "../src/lib/demo";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
});
afterEach(() => vi.unstubAllGlobals());

describe("App", () => {
  it("works with no server and no key: offline quiz from the sample notes", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText("Offline mode")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use sample notes" }));
    await user.click(screen.getByRole("button", { name: "Generate quiz" }));
    expect(await screen.findByRole("heading", { level: 2, name: /^Fill in the blank:/ })).toBeInTheDocument();
    await user.keyboard("1");
    expect(screen.getByText(/Correct\.|Not quite\./)).toBeInTheDocument();
  });

  it("asks for a key for topic quizzes when offline", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Offline mode");
    await user.click(screen.getByRole("tab", { name: "From a topic" }));
    expect(screen.getByRole("button", { name: "Generate quiz" })).toBeDisabled();
    expect(screen.getByText("Topic quizzes need Claude: add an API key below.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Anthropic API key"), "sk-ant-test");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect(screen.getByText("Claude · your key")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate quiz" })).toBeEnabled();
    sessionStorage.clear();
  });

  it("plays a demo quiz end to end with the keyboard and shows the score", async () => {
    const user = userEvent.setup();
    const quiz = DEMO_QUIZZES[1];
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(quiz.title) }));

    for (const q of quiz.questions) {
      expect(screen.getByRole("heading", { level: 2, name: q.question })).toBeInTheDocument();
      await user.keyboard(String(q.answerIndex + 1));
      expect(screen.getByText("Correct.")).toBeInTheDocument();
      await user.keyboard("{ArrowRight}");
    }

    expect(screen.getByRole("img", { name: "Score 100 percent" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retry/ })).not.toBeInTheDocument();
  });

  it("generates a quiz through the API and saves it to history", async () => {
    const user = userEvent.setup();
    const quiz = DEMO_QUIZZES[0];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/health"
          ? new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } })
          : new Response(JSON.stringify(quiz), { headers: { "content-type": "application/json" } }),
      ),
    );
    render(<App />);
    await screen.findByText("AI server connected");
    await user.click(screen.getByRole("tab", { name: "From a topic" }));
    await user.type(screen.getByLabelText("Topic"), "event loop");
    await user.click(screen.getByRole("button", { name: "Generate quiz" }));

    expect(await screen.findByRole("heading", { level: 2, name: quiz.questions[0].question })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← New quiz" }));
    const history = screen.getByRole("heading", { name: "Your recent quizzes" }).closest("section")!;
    expect(within(history).getByText(quiz.title)).toBeInTheDocument();
  });
});
