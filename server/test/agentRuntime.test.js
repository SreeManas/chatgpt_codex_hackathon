import test from "node:test";
import assert from "node:assert/strict";
import { createAgentRuntime } from "../src/agentRuntime.js";

test("falls back safely when the OpenAI API key is missing", async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  try {
    const runtime = createAgentRuntime();
    const result = await runtime.execute("Build a todo app");

    assert.equal(result.mode, "build");
    assert.equal(result.aiMode.live, false);
    assert.equal(result.projectState.features.todoApp, true);
    assert.ok(result.phases.some((phase) => phase.agent === "[PLANNER AGENT]"));
    assert.equal(result.phases.at(-1).agent, "[EVALUATOR AGENT]");
    assert.ok(result.fileChanges.some((file) => file.path === "src/components/TodoBoard.jsx" && file.action === "created"));
    assert.equal(result.evaluation.mode, "RL-inspired evaluation");
    assert.ok(result.evaluation.rewardScore > 0);
    assert.ok(typeof result.evaluation.improvementDelta === "number");
    assert.ok(result.evaluation.penalties.length >= 1);
    assert.ok(result.phases[0].response.includes("Fallback reason"));
  } finally {
    if (originalKey) {
      process.env.OPENAI_API_KEY = originalKey;
    }
  }
});

test("uses real agent responses when the OpenAI pipeline succeeds", async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalFetch = global.fetch;

  process.env.OPENAI_API_KEY = "test-key";

  const replies = [
    "1. Create a React client.\n2. Create an Express backend.\n3. Keep the evaluator after the improver.",
    [
      "Short explanation.",
      "```jsx",
      "// File: src/App.jsx",
      "export default function App() {",
      "  return <main>Todo Builder</main>;",
      "}",
      "```",
      "```js",
      "// File: server/routes/tasks.js",
      "export default function tasksRoute() {",
      "  return null;",
      "}",
      "```"
    ].join("\n"),
    "- The generated app is missing a dedicated todo board component.",
    [
      "Fixed version.",
      "```jsx",
      "// File: src/App.jsx",
      "export default function App() {",
      "  return <main><section>Todo Builder</section></main>;",
      "}",
      "```",
      "```jsx",
      "// File: src/components/TodoBoard.jsx",
      "export function TodoBoard() {",
      "  return <div>Board</div>;",
      "}",
      "```",
      "```js",
      "// File: server/routes/tasks.js",
      "export default function tasksRoute() {",
      "  return null;",
      "}",
      "```"
    ].join("\n"),
    [
      "Improved version.",
      "```jsx",
      "// File: src/App.jsx",
      "import { TodoBoard } from \"./components/TodoBoard\";",
      "export default function App() {",
      "  return <main><TodoBoard /></main>;",
      "}",
      "```",
      "```jsx",
      "// File: src/components/TodoBoard.jsx",
      "export function TodoBoard() {",
      "  return <section>Board</section>;",
      "}",
      "```",
      "```js",
      "// File: server/routes/tasks.js",
      "export default function tasksRoute() {",
      "  return null;",
      "}",
      "```"
    ].join("\n")
  ];

  global.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);

    assert.equal(payload.model, "gpt-4o-mini");

    return {
      ok: true,
      async json() {
        return {
          choices: [
            {
              message: {
                content: replies.shift()
              }
            }
          ]
        };
      }
    };
  };

  try {
    const runtime = createAgentRuntime();
    const result = await runtime.execute("Build a todo app");

    assert.equal(result.aiMode.live, true);
    assert.equal(result.phases[0].agent, "[PLANNER AGENT]");
    assert.ok(result.phases[0].response.includes("Create a React client"));
    assert.ok(result.phases[1].response.includes("// File: src/App.jsx"));
    assert.ok(result.fileChanges.some((file) => file.path === "src/App.jsx"));
    assert.ok(result.fileChanges.some((file) => file.path === "src/components/TodoBoard.jsx"));
    assert.ok(result.evaluation.rewardScore > 0);
    assert.ok(result.evaluation.improvementDelta >= 0);
    assert.ok(result.phases.at(-1).response.includes("Reward score"));
  } finally {
    global.fetch = originalFetch;

    if (originalKey) {
      process.env.OPENAI_API_KEY = originalKey;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
  }
});

test("falls back when the OpenAI request fails", async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalFetch = global.fetch;

  process.env.OPENAI_API_KEY = "test-key";
  global.fetch = async () => ({
    ok: false,
    async json() {
      return {
        error: {
          message: "rate limit"
        }
      };
    }
  });

  try {
    const runtime = createAgentRuntime();
    const result = await runtime.execute("Add dark mode to the app");

    assert.equal(result.aiMode.live, false);
    assert.ok(result.aiMode.error.includes("rate limit"));
    assert.equal(result.projectState.features.darkMode, true);
    assert.ok(result.fileChanges.some((file) => file.path === "src/components/ThemeToggle.jsx"));
    assert.equal(result.phases.at(-1).agent, "[EVALUATOR AGENT]");
    assert.ok(result.evaluation.rewardScore > 0);
  } finally {
    global.fetch = originalFetch;

    if (originalKey) {
      process.env.OPENAI_API_KEY = originalKey;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
  }
});
