function joinLines(lines) {
  return lines.filter(Boolean).join("\n");
}

function buildAppFile(state) {
  if (!state.foundationReady) {
    return "";
  }

  const darkModeImports = state.features.darkMode
    ? [
        'import { useEffect, useState } from "react";',
        'import { ThemeToggle } from "./components/ThemeToggle";'
      ]
    : ['import { useState } from "react";'];

  const darkModeState = state.features.darkMode
    ? [
        '',
        '  const [theme, setTheme] = useState(() => localStorage.getItem("todo-theme") || "light");',
        '',
        '  useEffect(() => {',
        '    document.documentElement.dataset.theme = theme;',
        '    localStorage.setItem("todo-theme", theme);',
        '  }, [theme]);'
      ]
    : [];

  const themeToggle = state.features.darkMode
    ? '          <ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} />'
    : "";

  const themeSummary = state.features.darkMode
    ? '          <p className="lede">The builder added a persistent theme toggle while preserving the original task flow.</p>'
    : '          <p className="lede">The builder created a small todo app and left clear seams for iterative improvements.</p>';

  return joinLines([
    ...darkModeImports,
    'import { TodoBoard } from "./components/TodoBoard";',
    "",
    "const seedTodos = [",
    '  { id: 1, title: "Review planner output", done: true },',
    '  { id: 2, title: "Ship builder changes", done: false },',
    '  { id: 3, title: "Validate dark mode behavior", done: false }',
    "];",
    "",
    "export default function App() {",
    "  const [todos, setTodos] = useState(seedTodos);",
    ...darkModeState,
    "",
    "  const pendingCount = todos.filter((item) => !item.done).length;",
    "",
    "  function addTodo(title) {",
    "    setTodos((current) => [",
    "      ...current,",
    "      { id: Date.now(), title, done: false }",
    "    ]);",
    "  }",
    "",
    "  function toggleTodo(id) {",
    "    setTodos((current) =>",
    "      current.map((item) => (item.id === id ? { ...item, done: !item.done } : item))",
    "    );",
    "  }",
    "",
    "  return (",
    '    <main className="shell">',
    '      <section className="hero">',
    '        <div>',
    '          <p className="eyebrow">Self-Improving AI Builder Output</p>',
    '          <h1>Autonomous Todo App</h1>',
             themeSummary,
    "        </div>",
    themeToggle,
    "      </section>",
    "",
    '      <section className="stats">',
    '        <article className="stat-card">',
    '          <span>Pending</span>',
    "          <strong>{pendingCount}</strong>",
    "        </article>",
    '        <article className="stat-card">',
    '          <span>Total tasks</span>',
    "          <strong>{todos.length}</strong>",
    "        </article>",
    '        <article className="stat-card">',
    '          <span>Runtime mode</span>',
    state.features.darkMode ? '          <strong>Light + Dark</strong>' : '          <strong>Light</strong>',
    "        </article>",
    "      </section>",
    "",
    "      <TodoBoard todos={todos} onAddTodo={addTodo} onToggleTodo={toggleTodo} />",
    "    </main>",
    "  );",
    "}"
  ]);
}

function buildTodoBoardFile() {
  return joinLines([
    'import { useState } from "react";',
    "",
    "export function TodoBoard({ todos, onAddTodo, onToggleTodo }) {",
    '  const [draft, setDraft] = useState("");',
    "",
    "  function submit(event) {",
    "    event.preventDefault();",
    "",
    "    if (!draft.trim()) {",
    "      return;",
    "    }",
    "",
    "    onAddTodo(draft.trim());",
    '    setDraft("");',
    "  }",
    "",
    "  return (",
    '    <section className="board">',
    '      <form className="composer" onSubmit={submit}>',
    '        <input',
    '          value={draft}',
    '          onChange={(event) => setDraft(event.target.value)}',
    '          placeholder="Ask the builder for another task"',
    '        />',
    '        <button type="submit">Add task</button>',
    "      </form>",
    "",
    '      <div className="todo-list">',
    "        {todos.map((todo) => (",
    '          <label key={todo.id} className="todo-item">',
    '            <input',
    '              type="checkbox"',
    '              checked={todo.done}',
    '              onChange={() => onToggleTodo(todo.id)}',
    '            />',
    '            <span>{todo.title}</span>',
    "          </label>",
    "        ))}",
    "      </div>",
    "    </section>",
    "  );",
    "}"
  ]);
}

function buildThemeToggleFile() {
  return joinLines([
    'export function ThemeToggle({ theme, onToggle }) {',
    "  return (",
    '    <button',
    '      className="theme-toggle"',
    '      type="button"',
    '      onClick={onToggle}',
    '      aria-label="Toggle color theme"',
    "    >",
    '      <span>{theme === "dark" ? "Dark" : "Light"}</span>',
    '      <span className="theme-pill">{theme === "dark" ? "Moon" : "Sun"}</span>',
    "    </button>",
    "  );",
    "}"
  ]);
}

function buildStylesFile(state) {
  const darkTheme = state.features.darkMode
    ? [
        "",
        '[data-theme="dark"] {',
        "  --bg: #09111f;",
        "  --surface: rgba(9, 17, 31, 0.78);",
        "  --surface-strong: rgba(12, 22, 39, 0.96);",
        "  --border: rgba(133, 163, 197, 0.22);",
        "  --text: #f3f7fb;",
        "  --muted: #9eb6cd;",
        "  --accent: #7dd3fc;",
        "  --accent-strong: #38bdf8;",
        "}"
      ]
    : [];

  const themeToggleStyles = state.features.darkMode
    ? [
        "",
        ".theme-toggle {",
        "  display: inline-flex;",
        "  align-items: center;",
        "  gap: 0.75rem;",
        "  border: 1px solid var(--border);",
        "  background: var(--surface-strong);",
        "  color: var(--text);",
        "  border-radius: 999px;",
        "  padding: 0.75rem 1rem;",
        "  cursor: pointer;",
        "}",
        "",
        ".theme-pill {",
        "  padding: 0.25rem 0.65rem;",
        "  border-radius: 999px;",
        "  background: rgba(14, 165, 233, 0.14);",
        "  color: var(--accent);",
        "  font-size: 0.82rem;",
        "}"
      ]
    : [];

  return joinLines([
    ":root {",
    "  --bg: #f3f7fb;",
    "  --surface: rgba(255, 255, 255, 0.76);",
    "  --surface-strong: rgba(255, 255, 255, 0.98);",
    "  --border: rgba(15, 23, 42, 0.1);",
    "  --text: #0f172a;",
    "  --muted: #526071;",
    "  --accent: #0f766e;",
    "  --accent-strong: #115e59;",
    "}",
    ...darkTheme,
    "",
    "* {",
    "  box-sizing: border-box;",
    "}",
    "",
    "body {",
    "  margin: 0;",
    '  font-family: "Space Grotesk", "Avenir Next", sans-serif;',
    "  background:",
    "    radial-gradient(circle at top, rgba(15, 118, 110, 0.14), transparent 32%),",
    "    linear-gradient(180deg, var(--bg), color-mix(in srgb, var(--bg), #ffffff 18%));",
    "  color: var(--text);",
    "}",
    "",
    ".shell {",
    "  width: min(960px, calc(100% - 2rem));",
    "  margin: 0 auto;",
    "  padding: 4rem 0 5rem;",
    "}",
    "",
    ".hero, .stats, .board {",
    "  border: 1px solid var(--border);",
    "  border-radius: 1.5rem;",
    "  background: var(--surface);",
    "  backdrop-filter: blur(18px);",
    "  box-shadow: 0 24px 80px rgba(15, 23, 42, 0.08);",
    "}",
    "",
    ".hero {",
    "  display: flex;",
    "  justify-content: space-between;",
    "  gap: 1rem;",
    "  padding: 1.5rem;",
    "}",
    "",
    ".eyebrow {",
    "  margin: 0 0 0.45rem;",
    "  text-transform: uppercase;",
    "  letter-spacing: 0.16em;",
    "  font-size: 0.72rem;",
    "  color: var(--accent);",
    "}",
    "",
    ".hero h1 {",
    "  margin: 0;",
    "  font-size: clamp(2rem, 5vw, 3.4rem);",
    "}",
    "",
    ".lede {",
    "  margin: 0.75rem 0 0;",
    "  max-width: 42rem;",
    "  color: var(--muted);",
    "}",
    "",
    ".stats {",
    "  display: grid;",
    "  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));",
    "  gap: 1rem;",
    "  margin: 1.25rem 0;",
    "  padding: 1.25rem;",
    "}",
    "",
    ".stat-card {",
    "  padding: 1rem;",
    "  border-radius: 1rem;",
    "  background: var(--surface-strong);",
    "}",
    "",
    ".stat-card span {",
    "  display: block;",
    "  font-size: 0.82rem;",
    "  color: var(--muted);",
    "}",
    "",
    ".stat-card strong {",
    "  display: block;",
    "  margin-top: 0.45rem;",
    "  font-size: 1.4rem;",
    "}",
    "",
    ".board {",
    "  padding: 1.5rem;",
    "}",
    "",
    ".composer {",
    "  display: flex;",
    "  gap: 0.75rem;",
    "  margin-bottom: 1rem;",
    "}",
    "",
    ".composer input {",
    "  flex: 1;",
    "  border-radius: 1rem;",
    "  border: 1px solid var(--border);",
    "  background: var(--surface-strong);",
    "  color: var(--text);",
    "  padding: 0.9rem 1rem;",
    "}",
    "",
    ".composer button {",
    "  border: none;",
    "  border-radius: 1rem;",
    "  background: linear-gradient(135deg, var(--accent), var(--accent-strong));",
    "  color: white;",
    "  padding: 0.9rem 1.25rem;",
    "  cursor: pointer;",
    "}",
    "",
    ".todo-list {",
    "  display: grid;",
    "  gap: 0.75rem;",
    "}",
    "",
    ".todo-item {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 0.75rem;",
    "  border-radius: 1rem;",
    "  border: 1px solid var(--border);",
    "  background: var(--surface-strong);",
    "  padding: 0.95rem 1rem;",
    "}",
    ...themeToggleStyles,
    "",
    "@media (max-width: 720px) {",
    "  .hero {",
    "    flex-direction: column;",
    "  }",
    "",
    "  .composer {",
    "    flex-direction: column;",
    "  }",
    "}"
  ]);
}

function buildTasksRoute() {
  return joinLines([
    'import { Router } from "express";',
    "",
    "const router = Router();",
    "",
    "router.get('/', (_request, response) => {",
    "  response.json({",
    '    tasks: [',
    '      { id: 1, title: "Review planner output", done: true },',
    '      { id: 2, title: "Ship builder changes", done: false }',
    "    ]",
    "  });",
    "});",
    "",
    "export default router;"
  ]);
}

export function renderGeneratedProject(state) {
  if (!state.foundationReady) {
    return [];
  }

  const files = [
    {
      path: "src/App.jsx",
      purpose: "Holds the todo application shell and wires in improvements such as theme support.",
      language: "jsx",
      content: buildAppFile(state)
    },
    {
      path: "src/components/TodoBoard.jsx",
      purpose: "Manages task creation and task completion interactions.",
      language: "jsx",
      content: buildTodoBoardFile()
    },
    {
      path: "src/styles.css",
      purpose: "Defines the demo todo app visual system and, when requested, the dark mode tokens.",
      language: "css",
      content: buildStylesFile(state)
    },
    {
      path: "server/routes/tasks.js",
      purpose: "Exposes a simple Express route for todo data.",
      language: "js",
      content: buildTasksRoute()
    }
  ];

  if (state.features.darkMode) {
    files.splice(2, 0, {
      path: "src/components/ThemeToggle.jsx",
      purpose: "Provides an accessible control for switching between light and dark themes.",
      language: "jsx",
      content: buildThemeToggleFile()
    });
  }

  return files;
}

