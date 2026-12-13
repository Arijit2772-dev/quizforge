import type { Quiz } from "../../shared/schema";

// Hand-written sample quizzes so the hosted demo works without an API key.
export const DEMO_QUIZZES: Quiz[] = [
  {
    title: "The JavaScript event loop",
    questions: [
      {
        question: "What does the event loop do when the call stack is empty?",
        options: [
          "Moves the next queued callback onto the call stack",
          "Restarts the JavaScript engine",
          "Runs every timer immediately regardless of delay",
          "Blocks until the user clicks something",
        ],
        answerIndex: 0,
        explanation: "When the stack is empty, the loop takes the next ready task (after draining microtasks) and runs it.",
        difficulty: "easy",
        sourceQuote: "",
      },
      {
        question: "Which callback runs first after this code: setTimeout(a, 0); Promise.resolve().then(b);",
        options: ["a", "b", "They run at the same time", "Neither runs"],
        answerIndex: 1,
        explanation: "Promise callbacks are microtasks, which run before the next macrotask such as a setTimeout callback.",
        difficulty: "medium",
        sourceQuote: "",
      },
      {
        question: "What does setTimeout(fn, 0) guarantee?",
        options: [
          "fn runs synchronously",
          "fn runs no earlier than the current script finishing",
          "fn runs before any pending promise callbacks",
          "fn runs exactly 0 ms later",
        ],
        answerIndex: 1,
        explanation: "A zero delay only queues fn as a task; it waits for the current stack and all microtasks to finish.",
        difficulty: "medium",
        sourceQuote: "",
      },
      {
        question: "Why can a long synchronous loop freeze a web page?",
        options: [
          "It uses up all available memory",
          "It disables the event loop permanently",
          "The main thread can't render or handle events until the loop ends",
          "Browsers cap loops at one second",
        ],
        answerIndex: 2,
        explanation: "Rendering and input handling share the main thread, so they wait until the running task completes.",
        difficulty: "easy",
        sourceQuote: "",
      },
      {
        question: "Where does an await pause execution of an async function resume from?",
        options: [
          "A new macrotask after all timers",
          "A microtask once the awaited promise settles",
          "A separate worker thread",
          "The start of the function",
        ],
        answerIndex: 1,
        explanation: "The rest of the async function is scheduled as a microtask continuation when the awaited promise settles.",
        difficulty: "hard",
        sourceQuote: "",
      },
    ],
  },
  {
    title: "CSS Flexbox basics",
    questions: [
      {
        question: "Which property makes an element a flex container?",
        options: ["display: flex", "position: flex", "flex: 1", "float: flex"],
        answerIndex: 0,
        explanation: "Setting display: flex (or inline-flex) turns the element into a flex container for its children.",
        difficulty: "easy",
        sourceQuote: "",
      },
      {
        question: "With flex-direction: row, which property aligns items along the main (horizontal) axis?",
        options: ["align-items", "justify-content", "align-content", "vertical-align"],
        answerIndex: 1,
        explanation: "justify-content works on the main axis; align-items works on the cross axis.",
        difficulty: "easy",
        sourceQuote: "",
      },
      {
        question: "What does flex: 1 on every child do in a row?",
        options: [
          "Makes each child exactly 1px wide",
          "Lets children share the free space equally",
          "Stacks the children vertically",
          "Prevents children from shrinking",
        ],
        answerIndex: 1,
        explanation: "flex: 1 sets flex-grow to 1 and flex-basis to 0, so the free space is split equally.",
        difficulty: "medium",
        sourceQuote: "",
      },
      {
        question: "Which property lets flex items move onto multiple lines?",
        options: ["flex-flow: column", "flex-wrap: wrap", "overflow: wrap", "white-space: wrap"],
        answerIndex: 1,
        explanation: "By default items stay on one line (nowrap); flex-wrap: wrap allows new lines.",
        difficulty: "easy",
        sourceQuote: "",
      },
      {
        question: "What does the gap property do in a flex container?",
        options: [
          "Adds space between flex items",
          "Adds padding inside each item",
          "Sets the container's outer margin",
          "Hides overflowing items",
        ],
        answerIndex: 0,
        explanation: "gap sets the spacing between adjacent items without adding space on the outer edges.",
        difficulty: "medium",
        sourceQuote: "",
      },
    ],
  },
];
