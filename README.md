# Self-Improving AI Builder

## Demo video

[Screen recording — Google Drive](https://drive.google.com/file/d/1o3SPvoiPuUNq1N8s8lX2-RYhQGV9bZup/view?usp=sharing) (`.mov` walkthrough of the app)

---

A **demo-ready, multi-agent “autonomous builder”** for the [chatgpt_codex_hackathon](https://github.com/SreeManas/chatgpt_codex_hackathon) project. It shows how an AI system could **plan → build → test → debug → improve → evaluate** software in a loop, with a React dashboard for prompts, timelines, generated files, scoring, and a **live HTML preview** of the synthesized UI.

The backend can call **OpenAI** for real agent responses, or run entirely **offline** with a deterministic simulated pipeline when no API key is configured.

---

## Table of contents

- [Demo video](#demo-video)
- [Features](#features)
- [Architecture](#architecture)
- [Agent pipeline](#agent-pipeline)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [API](#api)
- [Project structure](#project-structure)
- [Live preview](#live-preview)
- [Development notes](#development-notes)
- [License](#license)

---

## Features

- **Natural-language prompts** such as “Build a todo app” or “Add dark mode to the app.”
- **Six-phase agent run**, each surfaced in the UI with agent labels and responses:
  - `[PLANNER AGENT]` — high-level plan
  - `[BUILDER AGENT]` — code and file-oriented output
  - `[TESTER AGENT]` — test-oriented feedback
  - `[DEBUGGER AGENT]` — issue-focused analysis
  - `[IMPROVER AGENT]` — refinement suggestions
  - `[EVALUATOR AGENT]` — scoring and summary
- **Generated file viewer** with tabs, diff-style actions (created / updated / retained), and syntax-friendly display of contents.
- **Live preview** — simplified HTML rendering of generated JSX/React-style markup inside a sandboxed iframe (safe subset; not a full React runtime).
- **In-memory project state** so follow-up prompts can build on the previous virtual project (e.g. dark mode after the initial todo app).
- **Theme toggle** in the product UI (light/dark) independent of the “demo: add dark mode” agent flow.
- **Health and reset** endpoints for inspecting or clearing runtime state.

---

## Architecture

```text
┌─────────────────┐     proxy /api      ┌─────────────────┐
│  React (Vite)   │ ───────────────────► │  Express API    │
│  client/        │                      │  server/        │
└─────────────────┘                      └────────┬────────┘
                                                  │
                                                  ▼
                                         ┌─────────────────┐
                                         │  Agent runtime  │
                                         │  (+ OpenAI opt) │
                                         └─────────────────┘
```

- The **client** runs on a fixed Vite dev port (see [client/vite.config.js](client/vite.config.js)) and proxies `/api/*` to the Express server (default **3001**).
- The **server** owns all agent orchestration and returns a single JSON payload per `/api/agent-loop` call for the UI to render.

---

## Agent pipeline

Each run executes the phases in order. With **`OPENAI_API_KEY`** set, phases may use the OpenAI client where implemented; otherwise the runtime uses a **simulated** pipeline that still produces coherent file changes, scores, and narrative output for demos and tests.

The UI displays phase cards, the latest **file changes** (paths, purposes, actions), evaluation scores, and issues or improvements.

---

## Tech stack

| Layer    | Technology        |
|----------|-------------------|
| UI       | React 18, Vite 5  |
| API      | Express 4, CORS   |
| Runtime  | Node.js (ESM)     |
| Tests    | `node:test`       |
| Monorepo | npm workspaces    |

---

## Prerequisites

- **Node.js** 18+ (recommended 20 LTS) with **npm** 9+.

---

## Getting started

Clone the repository and install dependencies from the repo root:

```bash
git clone https://github.com/SreeManas/chatgpt_codex_hackathon.git
cd chatgpt_codex_hackathon
npm install
```

Start the API (terminal 1):

```bash
npm run dev:server
```

Start the web app (terminal 2):

```bash
npm run dev:client
```

Open the URL printed by Vite (by default the dev server uses port **5176** with `strictPort: true`; see [client/vite.config.js](client/vite.config.js)). The UI expects the API at **http://localhost:3001** (override with `PORT` on the server if needed).

---

## Configuration

### Optional: OpenAI

1. Copy the example env file:

   ```bash
   cp server/.env.example server/.env
   ```

2. Set your key in `server/.env`:

   ```bash
   OPENAI_API_KEY=sk-...
   ```

**Do not commit `server/.env`.** It is listed in [.gitignore](.gitignore).

If the key is missing or the API is unavailable, the app **still runs** using the simulated agent path.

### Server port

Default: `3001`. Override with:

```bash
PORT=3002 npm run dev:server
```

If you change the API port, update the Vite `server.proxy` target in [client/vite.config.js](client/vite.config.js) to match.

---

## Scripts

| Command            | Description                                      |
|--------------------|--------------------------------------------------|
| `npm run dev:client` | Vite dev server for the React app              |
| `npm run dev:server` | Express API with watch (`node --watch`)        |
| `npm run build`      | Production build of the client → `client/dist` |
| `npm test`           | Server unit tests (`node:test`)                |
| `npm run check`      | Runs tests then client build                    |

---

## API

Base URL (local): `http://localhost:3001`

| Method | Path               | Description |
|--------|--------------------|-------------|
| `GET`  | `/api/health`      | Liveness + snapshot of in-memory project state |
| `POST` | `/api/agent-loop`  | Body: `{ "prompt": "string" }` — runs the full agent loop |
| `POST` | `/api/reset`       | Clears runtime state |

---

## Project structure

```text
.
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx         # Main dashboard, file viewer, preview iframe
│   │   ├── api.js          # fetch helpers for /api/*
│   │   ├── preview.js      # JSX → safe HTML for live preview
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── server/                 # Express + agent runtime
│   ├── src/
│   │   ├── index.js        # HTTP routes
│   │   ├── agentRuntime.js # Orchestration, phases, file changes
│   │   ├── openaiClient.js # Optional OpenAI integration
│   │   └── projectTemplates.js
│   ├── test/
│   │   └── agentRuntime.test.js
│   ├── .env.example
│   └── package.json
├── package.json            # Workspaces + root scripts
└── README.md
```

---

## Live preview

The preview is a **best-effort static rendering** of generated JSX-like markup: attributes with JavaScript expressions are stripped or simplified, lists from `.map` are expanded with sample rows, and the result is injected into a **sandboxed iframe** (`sandbox="allow-scripts"`). It is meant for **visual demonstration**, not pixel-perfect parity with a real React bundle.

---

## Development notes

- **CORS** is enabled on the API for local development.
- Run **`npm run check`** before submitting changes to ensure tests and the client build pass.
- Never commit secrets; use `server/.env` locally only.

---

## License

This project is provided as-is for demonstration and hackathon purposes. Add a `LICENSE` file if you need a specific open-source terms.

---

## Repository

Upstream: [https://github.com/SreeManas/chatgpt_codex_hackathon](https://github.com/SreeManas/chatgpt_codex_hackathon)
