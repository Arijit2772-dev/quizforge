import { describe, expect, it } from "vitest";
import { auditQuiz } from "../shared/schema";
import { buildOfflineQuiz, extractTerms, splitSentences } from "../src/lib/offline";
import { loadKey, pickEngine, saveKey } from "../src/lib/engine";

const NOTES = `The TCP handshake
TCP is a connection-oriented protocol that runs on top of IP. A connection starts with a three-way handshake: the client sends SYN, the server replies with SYN-ACK, and the client answers with ACK. Each side picks an initial sequence number so that old packets from earlier connections are not mistaken for new data. TCP uses acknowledgements and retransmission timers to recover lost segments. Flow control uses a receive window that tells the sender how many bytes the receiver can accept. Congestion control starts with slow start, which doubles the congestion window every round trip until it reaches a threshold. UDP, by contrast, sends datagrams without a handshake and gives no delivery guarantee. HTTP/3 runs over QUIC, which is built on UDP and was standardised by the IETF in 2022. Port 443 is the default port for HTTPS traffic. A TCP connection is closed with a four-way exchange of FIN and ACK segments.`;

const req = (count = 5, input = NOTES) => ({ mode: "text" as const, input, count, difficulty: "mixed" as const });

describe("offline generator", () => {
  it("splits sentences and finds numbers, names and key words", () => {
    expect(splitSentences(NOTES).length).toBeGreaterThanOrEqual(9);
    const kinds = new Map(extractTerms(NOTES).map((t) => [t.text, t.kind]));
    expect(kinds.get("2022")).toBe("number");
    expect(kinds.get("443")).toBe("number");
    expect(kinds.get("IETF")).toBe("name");
    expect(kinds.get("handshake")).toBe("word");
  });

  it("builds a valid quiz whose answers come from the notes", () => {
    const quiz = buildOfflineQuiz(req(6));
    expect(quiz.questions).toHaveLength(6);
    expect(auditQuiz(quiz, 6)).toEqual([]);
    for (const q of quiz.questions) {
      const answer = q.options[q.answerIndex];
      expect(q.sourceQuote).toContain(answer);
      expect(q.question).toContain("_____");
      expect(q.question).not.toContain(` ${answer} `);
      expect(NOTES).toContain(q.sourceQuote);
    }
  });

  it("is deterministic and never repeats an answer", () => {
    const a = buildOfflineQuiz(req(8)), b = buildOfflineQuiz(req(8));
    expect(a).toEqual(b);
    const answers = a.questions.map((q) => q.options[q.answerIndex].toLowerCase());
    expect(new Set(answers).size).toBe(answers.length);
  });

  it("refuses text that is too short and topic mode", () => {
    expect(() => buildOfflineQuiz(req(3, "Cats are mammals that purr."))).toThrow(/too short/);
    expect(() => buildOfflineQuiz({ ...req(), mode: "topic" })).toThrow(/topic mode/);
  });
});

describe("engine selection", () => {
  it("prefers the server, then a browser key, then offline", () => {
    expect(pickEngine(true, "k")).toBe("server");
    expect(pickEngine(false, "k")).toBe("browser");
    expect(pickEngine(null, "")).toBe("offline");
  });

  it("keeps the key in sessionStorage unless asked to remember it", () => {
    saveKey("sk-test", false);
    expect(sessionStorage.getItem("quizforge.apiKey")).toBe("sk-test");
    expect(localStorage.getItem("quizforge.apiKey")).toBeNull();
    saveKey("sk-test2", true);
    expect(loadKey()).toBe("sk-test2");
    expect(sessionStorage.getItem("quizforge.apiKey")).toBeNull();
    saveKey("", false);
    expect(loadKey()).toBe("");
  });
});
