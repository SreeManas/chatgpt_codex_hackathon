import { useEffect, useState } from "react";
import { resetRuntime, runAgentLoop } from "./api";
import { buildLivePreview } from "./preview";

const starterPrompt = "Build a todo app";
const darkModePrompt = "Add dark mode to the app";
const promptSuggestions = [
  starterPrompt,
  darkModePrompt,
  "Improve the dashboard summary"
];

function StatCard({ label, value, tone = "default" }) {
  return (
    <article className={`stat-card stat-card-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function ArchitectureList({ title, items }) {
  return (
    <article className="architecture-card">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  );
}

function DetailList({ title, items, emptyLabel }) {
  return (
    <article className="evaluation-list-card">
      <h3>{title}</h3>
      {items.length === 0 ? <p>{emptyLabel}</p> : null}
      {items.length > 0 ? (
        <ul className="detail-list">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function formatDelta(value) {
  if (typeof value !== "number") {
    return "--";
  }

  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
}

export default function App() {
  const [prompt, setPrompt] = useState(starterPrompt);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [activeFile, setActiveFile] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("sib-theme") || "light");
  const [bootstrapped, setBootstrapped] = useState(false);
  const [previewState, setPreviewState] = useState(() => buildLivePreview(null));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("sib-theme", theme);
  }, [theme]);

  useEffect(() => {
    setPreviewState(buildLivePreview(result));
  }, [result]);

  useEffect(() => {
    if (bootstrapped) {
      return;
    }

    let cancelled = false;

    async function bootstrap() {
      setLoading(true);
      setError("");

      try {
        const data = await runAgentLoop(starterPrompt);

        if (cancelled) {
          return;
        }

        setResult(data);
        setHistory([data]);
        setActiveFile(data.fileChanges[0]?.path || "");
        setBootstrapped(true);
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [bootstrapped]);

  async function execute(nextPrompt = prompt) {
    setPrompt(nextPrompt);
    setLoading(true);
    setError("");

    try {
      const data = await runAgentLoop(nextPrompt);
      setResult(data);
      setActiveFile(data.fileChanges.find((file) => file.changed)?.path || data.fileChanges[0]?.path || "");
      setHistory((current) => [data, ...current].slice(0, 6));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReset() {
    setLoading(true);
    setError("");

    try {
      await resetRuntime();
      setResult(null);
      setHistory([]);
      setActiveFile("");
      setPrompt(starterPrompt);
      setBootstrapped(false);
      setPreviewState(buildLivePreview(null));
    } catch (requestError) {
      setError(requestError.message);
      setLoading(false);
    }
  }

  function handleRefreshPreview() {
    setPreviewState(buildLivePreview(result));
  }

  const changedFiles = result?.fileChanges.filter((file) => file.changed) || [];
  const evaluation = result?.evaluation;
  const aiMode = result?.aiMode;
  const selectedFile =
    result?.fileChanges.find((file) => file.path === activeFile) ||
    result?.fileChanges.find((file) => file.changed) ||
    result?.fileChanges[0];

  return (
    <div className="page-shell">
      <header className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Agentic System Demo</p>
          <h1>Self-Improving AI Builder</h1>
          <p className="hero-text">
            A React + Express demo that simulates a planner, builder, tester, debugger, improver, and
            evaluator loop while showing the generated code changes step by step. When the OpenAI API is
            available, the pipeline upgrades into a real AI-powered multi-agent flow.
          </p>
        </div>

        <div className="hero-controls">
          <button
            className="theme-switch"
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <span>{theme === "dark" ? "Dark Canvas" : "Light Canvas"}</span>
            <span className="theme-switch-pill">{theme === "dark" ? "Moon" : "Sun"}</span>
          </button>
          <div className="pulse-card">
            <span>Runtime</span>
            <strong>{loading ? "Working" : "Ready"}</strong>
          </div>
          <div className="pulse-card mode-card">
            <span>Real AI Mode</span>
            <strong>{aiMode?.live ? "ON" : "OFF"}</strong>
            <p>{aiMode?.live ? `${aiMode.provider} · ${aiMode.model}` : aiMode?.status || "Waiting for first run"}</p>
          </div>
        </div>
      </header>

      <section className="stats-grid">
        <StatCard label="Iterations" value={result?.projectState.iteration ?? 0} tone="accent" />
        <StatCard label="Files Touched" value={changedFiles.length} />
        <StatCard
          label="Checks Passed"
          value={result?.validations.filter((item) => item.status === "passed").length ?? 0}
        />
        <StatCard label="AI Provider" value={aiMode?.live ? "OpenAI" : "Fallback"} />
        <StatCard label="Reward Score" value={evaluation ? `${evaluation.rewardScore}/10` : "--"} />
        <StatCard label="Theme State" value={result?.projectState.features.darkMode ? "Adaptive" : "Light"} />
      </section>

      <main className="workspace-grid">
        <section className="panel command-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Input</p>
              <h2>Prompt the system</h2>
            </div>
            <button className="secondary-button" type="button" onClick={handleReset} disabled={loading}>
              Reset runtime
            </button>
          </div>

          <label className="prompt-label" htmlFor="agent-prompt">
            User request
          </label>
          <textarea
            id="agent-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Build a todo app"
            rows={5}
          />

          <div className="button-row">
            <button className="primary-button" type="button" onClick={() => execute()} disabled={loading}>
              {loading ? "Running agent loop..." : "Run agent loop"}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => execute(darkModePrompt)}
              disabled={loading}
            >
              Demo: add dark mode
            </button>
          </div>

          <div className="suggestion-list">
            {promptSuggestions.map((item) => (
              <button key={item} type="button" className="suggestion-chip" onClick={() => setPrompt(item)}>
                {item}
              </button>
            ))}
          </div>

            <div className="summary-card">
              <p className="eyebrow">Current outcome</p>
              <p>{result?.summary || "Run a request to see the agent system build and improve code."}</p>
              {aiMode?.error ? <p className="mode-warning">{aiMode.error}</p> : null}
            </div>

          {error ? <p className="error-banner">{error}</p> : null}

          <div className="history-block">
            <div className="panel-heading compact">
              <h3>Recent runs</h3>
            </div>
            <div className="history-list">
              {history.length === 0 ? <p>No runs yet.</p> : null}
              {history.map((item) => (
                <button
                  key={item.runId}
                  type="button"
                  className="history-item"
                  onClick={() => {
                    setResult(item);
                    setActiveFile(item.fileChanges.find((file) => file.changed)?.path || item.fileChanges[0]?.path || "");
                    setPrompt(item.prompt);
                  }}
                >
                  <span>{item.prompt}</span>
                  <strong>{item.mode}</strong>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Execution</p>
              <h2>Agent loop</h2>
            </div>
            <span className="inline-tag">{result?.mode || "waiting"}</span>
          </div>

          <div className="agent-stack">
            {(result?.phases || []).map((phase) => (
              <article key={phase.agent} className="agent-card">
                <div className="agent-title-row">
                  <h3>{phase.agent}</h3>
                  <span>{phase.files.length} files</span>
                </div>
                <p>{phase.summary}</p>
                <ul className="notes-list">
                  {phase.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                {phase.response ? (
                  <pre className="agent-response">
                    <code>{phase.response}</code>
                  </pre>
                ) : null}
                {phase.files.length > 0 ? (
                  <div className="file-tag-row">
                    {phase.files.map((file) => (
                      <span key={`${phase.agent}-${file.path}`} className={`file-tag file-tag-${file.action}`}>
                        {file.action} {file.path}
                      </span>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      </main>

      <section className="lower-grid">
        <section className="panel file-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Output</p>
              <h2>Generated files</h2>
            </div>
            <span className="inline-tag">{changedFiles.length} changed</span>
          </div>

          <div className="file-tab-row">
            {(result?.fileChanges || []).map((file) => (
              <button
                key={file.path}
                type="button"
                className={`file-tab ${activeFile === file.path ? "file-tab-active" : ""}`}
                onClick={() => setActiveFile(file.path)}
              >
                <span>{file.path}</span>
                <strong>{file.action}</strong>
              </button>
            ))}
          </div>

          <div className="code-card">
            <div className="code-meta">
              <div>
                <strong>{selectedFile?.path || "No file selected"}</strong>
                <p>{selectedFile?.purpose || "The builder will show file purpose here."}</p>
              </div>
              <span className={`file-tag file-tag-${selectedFile?.action || "retained"}`}>
                {selectedFile?.action || "idle"}
              </span>
            </div>
            <pre>
              <code>{selectedFile?.content || "// Run the agent loop to inspect generated code."}</code>
            </pre>
          </div>

          <div className="preview-block">
            <div className="panel-heading compact">
              <div>
                <p className="eyebrow">Preview</p>
                <h3>Live Preview</h3>
              </div>
              <div className="preview-actions">
                <span className="inline-tag">Preview Status: {previewState.status}</span>
                <button className="secondary-button" type="button" onClick={handleRefreshPreview} disabled={!result}>
                  Refresh Preview
                </button>
              </div>
            </div>

            <p className="preview-caption">
              Live Preview (AI Generated UI). Preview is a simplified rendering of generated UI.
              {previewState.source ? ` Source: ${previewState.source}.` : ""}
            </p>

            {previewState.srcDoc ? (
              <iframe
                title="AI Generated UI Preview"
                className="preview-frame"
                sandbox="allow-scripts"
                srcDoc={previewState.srcDoc}
              />
            ) : (
              <div className="preview-fallback">
                <strong>{previewState.message}</strong>
                <p>
                  {previewState.source
                    ? `Source: ${previewState.source}`
                    : "A simplified visual preview is ready."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="panel report-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Design</p>
              <h2>Architecture, checks, and evaluation</h2>
            </div>
          </div>

          <div className="architecture-grid">
            <ArchitectureList title="Frontend" items={result?.architecture.frontend || []} />
            <ArchitectureList title="Backend" items={result?.architecture.backend || []} />
            <ArchitectureList title="State" items={result?.architecture.state || []} />
          </div>

          <div className="evaluation-block">
            <div className="panel-heading compact">
              <h3>Evaluator Agent</h3>
              <span className="inline-tag">{evaluation ? `${evaluation.rewardScore}/10` : "waiting"}</span>
            </div>

            <p className="evaluation-mode-label">{evaluation?.mode || "RL-inspired evaluation"}</p>

            <div className="evaluation-header">
              <div className="evaluation-score-card">
                <strong>{evaluation ? `${evaluation.rewardScore}/10` : "--"}</strong>
                <span>Reward score</span>
              </div>

              <div className="evaluation-breakdown">
                <span className="quality-chip">
                  Structure +{evaluation?.breakdown.structureReward ?? "--"}/3
                </span>
                <span className="quality-chip">
                  Readability +{evaluation?.breakdown.readabilityReward ?? "--"}/3
                </span>
                <span className="quality-chip">
                  Modularity +{evaluation?.breakdown.modularityReward ?? "--"}/2
                </span>
                <span className="quality-chip quality-chip-penalty">
                  Bugs -{evaluation?.breakdown.bugsPenalty ?? "--"}/2
                </span>
                <span className="quality-chip quality-chip-penalty">
                  Naming -{evaluation?.breakdown.namingPenalty ?? "--"}/1
                </span>
              </div>
            </div>

            <div className="evaluation-meta-row">
              <span className="inline-tag">Improvement: {formatDelta(evaluation?.improvementDelta)}</span>
              <span className="inline-tag">
                Before {typeof evaluation?.beforeRewardScore === "number" ? `${evaluation.beforeRewardScore}/10` : "--"}
              </span>
              <span className="inline-tag">
                After {typeof evaluation?.afterRewardScore === "number" ? `${evaluation.afterRewardScore}/10` : "--"}
              </span>
            </div>

            <p className="evaluation-summary">
              {evaluation?.summary || "Run the agent loop to generate code and receive an evaluation."}
            </p>

            <div className="evaluation-columns">
              <DetailList
                title="Penalties"
                items={evaluation?.penalties || []}
                emptyLabel="The evaluator has not reported penalties yet."
              />
              <DetailList
                title="Issues"
                items={evaluation?.issues || []}
                emptyLabel="The evaluator has not reported issues yet."
              />
              <DetailList
                title="Suggested improvements"
                items={evaluation?.improvements || []}
                emptyLabel="The evaluator has not suggested improvements yet."
              />
            </div>
          </div>

          <div className="validation-block">
            <h3>Validation results</h3>
            <ul className="validation-list">
              {(result?.validations || []).map((item) => (
                <li key={item.name} className={`validation-item validation-item-${item.status}`}>
                  <strong>{item.name}</strong>
                  <span>{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="demo-block">
            <h3>Demo mode</h3>
            <p>
              The initial load auto-runs <code>{starterPrompt}</code>. Use the dark mode demo button to trigger the
              required follow-up scenario: <code>{darkModePrompt}</code>. Set <code>OPENAI_API_KEY</code> on the
              backend to enable the real multi-agent OpenAI pipeline.
            </p>
          </div>
        </section>
      </section>
    </div>
  );
}
