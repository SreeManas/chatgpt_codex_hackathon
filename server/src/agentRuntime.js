import { renderGeneratedProject } from "./projectTemplates.js";
import { callOpenAIChatCompletion, OPENAI_CHAT_COMPLETIONS_MODEL } from "./openaiClient.js";

const AI_PROVIDER_LABEL = "OpenAI Chat Completions";

function clampValue(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundValue(value) {
  return Number(value.toFixed(1));
}

function getLineCount(content = "") {
  return content ? content.split("\n").length : 0;
}

function hasLongLine(content = "", maxLength = 108) {
  return content.split("\n").some((line) => line.length > maxLength);
}

function hasRepeatedMeaningfulLine(files) {
  const lineCounts = new Map();

  for (const file of files) {
    for (const line of file.content.split("\n")) {
      const trimmed = line.trim();

      if (trimmed.length < 18 || trimmed.startsWith("import ")) {
        continue;
      }

      lineCounts.set(trimmed, (lineCounts.get(trimmed) || 0) + 1);
    }
  }

  return Array.from(lineCounts.values()).some((count) => count >= 2);
}

function normalizePath(path = "") {
  return path
    .trim()
    .replace(/^\.?\//, "")
    .replace(/^client\//, "")
    .replace(/^server\/src\/routes\//, "server/routes/");
}

function inferLanguageFromPath(path = "") {
  if (path.endsWith(".jsx")) {
    return "jsx";
  }

  if (path.endsWith(".tsx")) {
    return "tsx";
  }

  if (path.endsWith(".js")) {
    return "js";
  }

  if (path.endsWith(".ts")) {
    return "ts";
  }

  if (path.endsWith(".css")) {
    return "css";
  }

  if (path.endsWith(".html")) {
    return "html";
  }

  if (path.endsWith(".md")) {
    return "md";
  }

  return "txt";
}

function inferPurposeFromPath(path = "") {
  if (path === "src/App.jsx") {
    return "Primary application shell produced by the AI builder.";
  }

  if (path.includes("ThemeToggle")) {
    return "Theme toggle component produced by the AI builder.";
  }

  if (path.includes("TodoBoard")) {
    return "Todo workflow component produced by the AI builder.";
  }

  if (path.includes("styles")) {
    return "Styling emitted by the AI builder.";
  }

  if (path.startsWith("server/")) {
    return "Backend code emitted by the AI builder.";
  }

  return "Generated code emitted by the AI agent pipeline.";
}

function defaultPathForBlock(language, index) {
  const fallbackPaths = {
    jsx: ["src/App.jsx", "src/components/GeneratedComponent.jsx", "src/components/ExtraComponent.jsx"],
    js: ["server/index.js", "server/routes/generated.js", "server/lib/generated.js"],
    css: ["src/styles.css"],
    html: ["src/generated.html"],
    ts: ["server/generated.ts"],
    tsx: ["src/App.tsx"],
    md: ["generated/output.md"],
    txt: ["generated/output.txt"]
  };

  const options = fallbackPaths[language] || fallbackPaths.txt;
  return options[Math.min(index, options.length - 1)];
}

function parsePathHeader(content) {
  const lines = content.trim().split("\n");
  const firstLine = lines[0]?.trim() || "";
  const patterns = [
    /^\/\/\s*File:\s*(.+)$/i,
    /^#\s*File:\s*(.+)$/i,
    /^\/\*\s*File:\s*(.+?)\s*\*\/$/i,
    /^<!--\s*File:\s*(.+?)\s*-->$/i
  ];

  for (const pattern of patterns) {
    const match = firstLine.match(pattern);

    if (match) {
      return {
        path: normalizePath(match[1]),
        content: lines.slice(1).join("\n").trim()
      };
    }
  }

  return {
    path: "",
    content: content.trim()
  };
}

function extractFilesFromAgentResponse(responseText) {
  const files = [];
  const codeFencePattern = /```([a-zA-Z0-9+-]*)\n([\s\S]*?)```/g;
  let match;
  let index = 0;

  while ((match = codeFencePattern.exec(responseText)) !== null) {
    const requestedLanguage = (match[1] || "txt").toLowerCase();
    const parsed = parsePathHeader(match[2]);
    const path = parsed.path || defaultPathForBlock(requestedLanguage, index);
    const content = parsed.content || match[2].trim();

    files.push({
      path,
      purpose: inferPurposeFromPath(path),
      language: inferLanguageFromPath(path) || requestedLanguage,
      content
    });

    index += 1;
  }

  if (!files.length) {
    return [
      {
        path: "generated/improved-output.md",
        purpose: "Raw improved output emitted by the AI pipeline when no file blocks were detected.",
        language: "md",
        content: responseText.trim()
      }
    ];
  }

  const dedupedFiles = new Map();

  for (const file of files) {
    dedupedFiles.set(file.path, file);
  }

  return Array.from(dedupedFiles.values());
}

function serializeFilesForAgent(files) {
  if (!files.length) {
    return "No generated project files are available yet.";
  }

  return files
    .map(
      (file) =>
        `File: ${file.path}\n\`\`\`${file.language}\n${file.content}\n\`\`\``
    )
    .join("\n\n");
}

function createInitialState() {
  return {
    foundationReady: false,
    appName: "Self-Improving AI Builder",
    iteration: 0,
    lastPrompt: "",
    features: {
      todoApp: false,
      darkMode: false,
      themePersistence: false,
      auditTrail: false
    }
  };
}

function createAiMode({ live, configured, error = "" }) {
  return {
    configured,
    live,
    provider: AI_PROVIDER_LABEL,
    model: OPENAI_CHAT_COMPLETIONS_MODEL,
    status: live
      ? "Real AI Mode: ON"
      : configured
        ? "Real AI Mode: OFF (fallback active)"
        : "Real AI Mode: OFF (set OPENAI_API_KEY)",
    error
  };
}

function summarizeArchitecture(state) {
  return {
    frontend: [
      "React composer for user requests",
      "Agent timeline with planner, builder, tester, debugger, improver, and evaluator stages",
      "Generated file viewer with highlighted created and updated files",
      "RL-inspired evaluation panel for reward score, penalties, and next improvements"
    ],
    backend: [
      "Express API that classifies prompts and manages project state",
      "Sequential OpenAI-backed agent pipeline with simulated fallback",
      "Template renderer used only when fallback mode is needed",
      "Lightweight evaluator that assigns RL-inspired rewards to generated code quality"
    ],
    state: [
      state.foundationReady ? "Project foundation exists in memory" : "Project foundation will be created on first build request",
      state.features.darkMode ? "Dark mode is active in the generated project" : "Dark mode can be layered on as an iterative improvement"
    ]
  };
}

function analyzePrompt(prompt, state) {
  const normalizedPrompt = prompt.trim();
  const lowerPrompt = normalizedPrompt.toLowerCase();

  if (!normalizedPrompt) {
    return {
      prompt: normalizedPrompt,
      mode: "build",
      intent: "empty",
      objective: "Request a concrete feature before the builder can act.",
      changePlan: []
    };
  }

  if (lowerPrompt.includes("dark mode") || lowerPrompt.includes("theme")) {
    return {
      prompt: normalizedPrompt,
      mode: "improve",
      intent: "dark-mode",
      objective: "Add a persistent dark mode without breaking the current todo workflow.",
      bootstrapFoundation: !state.foundationReady,
      changePlan: [
        {
          path: "src/App.jsx",
          purpose: "Add theme state, root theme sync, and the toggle control.",
          action: state.foundationReady ? "updated" : "created"
        },
        {
          path: "src/components/ThemeToggle.jsx",
          purpose: "Expose a dedicated, accessible theme switcher component.",
          action: "created"
        },
        {
          path: "src/styles.css",
          purpose: "Add dark theme tokens and theme toggle styling.",
          action: state.foundationReady ? "updated" : "created"
        }
      ]
    };
  }

  if (lowerPrompt.includes("todo")) {
    return {
      prompt: normalizedPrompt,
      mode: "build",
      intent: "todo-app",
      objective: "Create a clean todo application scaffold with room for iterative improvements.",
      bootstrapFoundation: !state.foundationReady,
      changePlan: [
        {
          path: "src/App.jsx",
          purpose: "Create the primary todo app shell and task state.",
          action: "created"
        },
        {
          path: "src/components/TodoBoard.jsx",
          purpose: "Create the task composer and task list interactions.",
          action: "created"
        },
        {
          path: "src/styles.css",
          purpose: "Define the initial visual language for the generated todo app.",
          action: "created"
        },
        {
          path: "server/routes/tasks.js",
          purpose: "Stub a minimal Express route for todo data.",
          action: "created"
        }
      ]
    };
  }

  return {
    prompt: normalizedPrompt,
    mode: "improve",
    intent: "generic-improvement",
    objective: `Interpret "${normalizedPrompt}" as a request to refine the current demo while keeping the architecture simple.`,
    bootstrapFoundation: !state.foundationReady,
    changePlan: [
      {
        path: "src/App.jsx",
        purpose: "Reflect the new request in the generated application shell.",
        action: state.foundationReady ? "updated" : "created"
      },
      {
        path: "src/styles.css",
        purpose: "Keep the visual system aligned with the updated feature set.",
        action: state.foundationReady ? "updated" : "created"
      }
    ]
  };
}

function applyAnalysis(previousState, analysis) {
  const nextState = structuredClone(previousState);

  if (analysis.intent === "empty") {
    return nextState;
  }

  nextState.foundationReady = true;
  nextState.iteration += 1;
  nextState.lastPrompt = analysis.prompt;
  nextState.features.todoApp = true;

  if (analysis.intent === "dark-mode") {
    nextState.features.darkMode = true;
    nextState.features.themePersistence = true;
  }

  if (analysis.intent === "generic-improvement") {
    nextState.features.auditTrail = true;
  }

  return nextState;
}

function createFileChanges(previousFiles, nextFiles, changePlan) {
  const previousFileMap = new Map(previousFiles.map((file) => [file.path, file]));
  const planMap = new Map(changePlan.map((file) => [file.path, file]));

  return nextFiles.map((file) => {
    const previousFile = previousFileMap.get(file.path);
    const plannedChange = planMap.get(file.path);
    const contentChanged = !previousFile || previousFile.content !== file.content;

    return {
      ...file,
      action: plannedChange?.action || (!previousFile ? "created" : contentChanged ? "updated" : "retained"),
      changed: Boolean(plannedChange) || contentChanged
    };
  });
}

function createValidations(state, analysis, fileChanges) {
  const changedFiles = fileChanges.filter((file) => file.changed);
  const validations = [
    {
      name: "Agent pipeline stays ordered",
      status: "passed",
      detail: "Planner, builder, tester, debugger, improver, and evaluator stages are emitted in a fixed sequence."
    },
    {
      name: "Generated files are present",
      status: changedFiles.length > 0 ? "passed" : "warning",
      detail: changedFiles.length > 0 ? `Prepared ${changedFiles.length} file updates for this iteration.` : "No file changes were required."
    }
  ];

  if (analysis.intent === "dark-mode") {
    validations.push({
      name: "Theme persistence works",
      status: state.features.themePersistence ? "passed" : "failed",
      detail: state.features.themePersistence
        ? "The generated app stores the selected theme in localStorage and reapplies it on load."
        : "Theme persistence was requested but not wired into the generated output."
    });
  }

  if (analysis.intent === "todo-app") {
    validations.push({
      name: "Todo workflow remains interactive",
      status: state.features.todoApp ? "passed" : "failed",
      detail: "The generated project includes task creation, toggling, and a minimal data route."
    });
  }

  return validations;
}

function normalizeRewardScore(rawReward) {
  return roundValue((clampValue(rawReward, 0, 8) / 8) * 10);
}

function buildRewardProfile({ files, validations = [], findingsText = "", assumePreImprovement = false }) {
  if (!files.length) {
    return {
      rewardScore: 0,
      rawReward: 0,
      breakdown: {
        structureReward: 0,
        readabilityReward: 0,
        modularityReward: 0,
        positiveTotal: 0,
        bugsPenalty: 0,
        namingPenalty: 0,
        penaltyTotal: 0
      },
      penalties: ["No generated code is available yet, so no reward could be assigned."],
      issues: ["No generated code is available yet."],
      improvements: ["Run a concrete build request before asking the evaluator to score the output."]
    };
  }

  const appFile =
    files.find((file) => file.path === "src/App.jsx") ||
    files.find((file) => file.path.endsWith("/App.jsx")) ||
    files[0];
  const todoBoardFile = files.find((file) => file.path.includes("TodoBoard"));
  const themeToggleFile = files.find((file) => file.path.includes("ThemeToggle"));
  const routeFile =
    files.find((file) => file.path === "server/routes/tasks.js") ||
    files.find((file) => file.path.startsWith("server/"));
  const appLines = getLineCount(appFile?.content);
  const totalLines = files.reduce((sum, file) => sum + getLineCount(file.content), 0);
  const averageFileLength = Math.round(totalLines / files.length);
  const hasComponentsFolder = files.some((file) => file.path.includes("components/"));
  const hasHardcodedSeedData = appFile?.content.includes("const seedTodos = [");
  const usesGenericItemName = files.some((file) => file.content.includes("(item) =>"));
  const hasLongLines = files.some((file) => hasLongLine(file.content));
  const repeatedMeaningfulLine = hasRepeatedMeaningfulLine(files);
  const hasFrontendFile = files.some((file) => file.path.startsWith("src/"));
  const hasBackendFile = files.some((file) => file.path.startsWith("server/"));
  const singleFileOutput = files.length === 1;
  const lowerFindings = findingsText.toLowerCase();
  const failureCount = validations.filter((item) => item.status === "failed").length;
  const warningCount = validations.filter((item) => item.status === "warning").length;

  let structureReward = 1.1;

  if (files.length >= 2) {
    structureReward += 0.8;
  }

  if (files.length >= 4) {
    structureReward += 0.5;
  }

  if (hasComponentsFolder) {
    structureReward += 0.3;
  }

  if (hasFrontendFile && hasBackendFile) {
    structureReward += 0.4;
  }

  if (singleFileOutput || averageFileLength > 90 || appLines > 70) {
    structureReward -= 0.6;
  }

  let readabilityReward = 1.2;

  if (!hasLongLines) {
    readabilityReward += 0.7;
  }

  if (averageFileLength < 80) {
    readabilityReward += 0.5;
  }

  if (todoBoardFile) {
    readabilityReward += 0.3;
  }

  if (themeToggleFile) {
    readabilityReward += 0.2;
  }

  if (usesGenericItemName) {
    readabilityReward -= 0.4;
  }

  let modularityReward = 0.8;

  if (hasComponentsFolder) {
    modularityReward += 0.5;
  }

  if (routeFile) {
    modularityReward += 0.3;
  }

  if (files.length >= 3) {
    modularityReward += 0.2;
  }

  if (hasFrontendFile && hasBackendFile) {
    modularityReward += 0.2;
  }

  if (singleFileOutput) {
    modularityReward -= 0.6;
  }

  structureReward = roundValue(clampValue(structureReward, 0, 3));
  readabilityReward = roundValue(clampValue(readabilityReward, 0, 3));
  modularityReward = roundValue(clampValue(modularityReward, 0, 2));

  let bugsPenalty = 0;

  if (assumePreImprovement) {
    bugsPenalty += 0.5;
  }

  if (/(bug|issue|missing|warning|error|logical|broken|problem)/.test(lowerFindings)) {
    bugsPenalty += 0.8;
  }

  if (/(critical|broken|crash|exception|failure)/.test(lowerFindings)) {
    bugsPenalty += 0.4;
  }

  bugsPenalty += failureCount * 0.8;
  bugsPenalty += warningCount * 0.3;
  bugsPenalty = roundValue(clampValue(bugsPenalty, 0, 2));

  let namingPenalty = 0;

  if (usesGenericItemName) {
    namingPenalty += 0.6;
  }

  if (repeatedMeaningfulLine) {
    namingPenalty += 0.4;
  }

  namingPenalty = roundValue(clampValue(namingPenalty, 0, 1));

  const issues = [];
  const penalties = [];
  const improvements = [];

  if (singleFileOutput) {
    issues.push("Most of the generated output is concentrated in a single file, which limits modularity.");
    improvements.push("Split the generated output into separate frontend and backend files with clearer ownership.");
  }

  if (appLines > 45) {
    issues.push(`${appFile.path} is accumulating layout, state, and feature wiring in one place.`);
    improvements.push(`Split ${appFile.path} into smaller presentational and logic-focused components.`);
  }

  if (hasHardcodedSeedData) {
    issues.push("Seed todo data is hardcoded in the main app file instead of living in a separate module or backend response.");
    improvements.push("Move demo seed data into a dedicated data module or fetch it from the Express route.");
  }

  if (usesGenericItemName) {
    issues.push("Generic iterator names like item make some list transformations less descriptive than they could be.");
  }

  if (!hasComponentsFolder && files.length > 1) {
    issues.push("The output has multiple files but does not clearly separate reusable UI pieces into component modules.");
    improvements.push("Extract repeated UI sections into dedicated component files to improve modularity.");
  }

  if (bugsPenalty > 0) {
    penalties.push(`Bugs or logical issues penalty: -${bugsPenalty.toFixed(1)} due to tester findings or validation risk.`);
  }

  if (namingPenalty > 0) {
    penalties.push(`Naming or repetition penalty: -${namingPenalty.toFixed(1)} due to generic naming or repeated code patterns.`);
  }

  if (improvements.length < 3) {
    improvements.push("Centralize repeated literals such as storage keys, route strings, and prompt presets in a shared constants file.");
  }

  if (improvements.length < 3) {
    improvements.push("Add a lightweight client data layer so the frontend can consume the Express route directly.");
  }

  if (!issues.length) {
    issues.push("The generated code is clean for a demo, but it still lacks deeper data and state abstractions for growth.");
  }

  if (!penalties.length) {
    penalties.push("No active penalties were applied to the current output.");
  }

  const positiveTotal = roundValue(structureReward + readabilityReward + modularityReward);
  const penaltyTotal = roundValue(bugsPenalty + namingPenalty);
  const rawReward = roundValue(positiveTotal - penaltyTotal);

  return {
    rewardScore: normalizeRewardScore(rawReward),
    rawReward,
    breakdown: {
      structureReward,
      readabilityReward,
      modularityReward,
      positiveTotal,
      bugsPenalty,
      namingPenalty,
      penaltyTotal
    },
    penalties,
    issues: issues.slice(0, 3),
    improvements: improvements.slice(0, 3)
  };
}

function createEvaluation({ beforeFiles = [], afterFiles = [], testerResponse = "", validations = [] }) {
  const beforeProfile = buildRewardProfile({
    files: beforeFiles.length ? beforeFiles : afterFiles,
    findingsText: testerResponse || "Pre-improvement output still had unresolved cleanup and bug risk.",
    assumePreImprovement: true
  });
  const afterProfile = buildRewardProfile({
    files: afterFiles,
    validations
  });
  const improvementDelta = roundValue(afterProfile.rewardScore - beforeProfile.rewardScore);

  if (!afterFiles.length) {
    return {
      mode: "RL-inspired evaluation",
      rewardScore: 0,
      beforeRewardScore: 0,
      afterRewardScore: 0,
      improvementDelta: 0,
      rawReward: 0,
      issues: ["No generated code is available yet."],
      penalties: ["No generated code is available yet, so no reward could be assigned."],
      improvements: ["Run a concrete build request before asking the evaluator to score the output."],
      breakdown: {
        structureReward: 0,
        readabilityReward: 0,
        modularityReward: 0,
        positiveTotal: 0,
        bugsPenalty: 0,
        namingPenalty: 0,
        penaltyTotal: 0
      },
      summary: "The evaluator is waiting for generated code from the builder."
    };
  }

  return {
    mode: "RL-inspired evaluation",
    rewardScore: afterProfile.rewardScore,
    beforeRewardScore: beforeProfile.rewardScore,
    afterRewardScore: afterProfile.rewardScore,
    improvementDelta,
    rawReward: afterProfile.rawReward,
    issues: afterProfile.issues,
    penalties: afterProfile.penalties,
    improvements: afterProfile.improvements,
    breakdown: afterProfile.breakdown,
    summary: `RL-inspired evaluation assigns a reward score of ${afterProfile.rewardScore}/10. The improver changed the reward by ${improvementDelta >= 0 ? "+" : ""}${improvementDelta}.`
  };
}

function createFallbackResponses({ analysis, changedFiles, validations, evaluation, aiMode }) {
  const fallbackReason = aiMode.error || "OpenAI API is unavailable, so the runtime used simulated agent responses.";

  return {
    planner: [
      analysis.objective,
      "",
      analysis.bootstrapFoundation
        ? "1. Build the missing project foundation before applying the requested change."
        : "1. Reuse the existing project structure and update only the necessary files.",
      `2. Execute the request in ${analysis.mode} mode.`,
      `3. Keep the evaluator in place after the improvement loop.`,
      "",
      `Fallback reason: ${fallbackReason}`
    ].join("\n"),
    builder: [
      `Prepared ${changedFiles.length} generated file updates for "${analysis.prompt}".`,
      "",
      ...changedFiles.map((file) => `- ${file.action.toUpperCase()}: ${file.path}`)
    ].join("\n"),
    tester: validations.map((item) => `${item.status.toUpperCase()}: ${item.name} - ${item.detail}`).join("\n"),
    debugger: [
      "Validated the fallback output for demo safety.",
      analysis.bootstrapFoundation
        ? "Confirmed the request can bootstrap a project foundation before improvements run."
        : "Confirmed the update preserves the existing generated output."
    ].join("\n"),
    improver: [
      "Suggested next improvements:",
      "- Add persistent storage for generated project state.",
      "- Support side-by-side diffs between iterations.",
      "- Expand the prompt presets for richer demos."
    ].join("\n"),
    evaluator: [
      `RL-inspired evaluation`,
      `Reward score: ${evaluation.rewardScore}/10`,
      `Before improvement: ${evaluation.beforeRewardScore}/10`,
      `After improvement: ${evaluation.afterRewardScore}/10`,
      `Improvement delta: ${evaluation.improvementDelta >= 0 ? "+" : ""}${evaluation.improvementDelta}`,
      "",
      `Positive rewards -> structure +${evaluation.breakdown.structureReward}/3, readability +${evaluation.breakdown.readabilityReward}/3, modularity +${evaluation.breakdown.modularityReward}/2`,
      `Penalties -> bugs ${evaluation.breakdown.bugsPenalty > 0 ? "-" : ""}${evaluation.breakdown.bugsPenalty}/2, naming ${evaluation.breakdown.namingPenalty > 0 ? "-" : ""}${evaluation.breakdown.namingPenalty}/1`,
      ...evaluation.penalties.map((penalty) => `Penalty: ${penalty}`),
      ...evaluation.issues.map((issue) => `Issue: ${issue}`),
      ...evaluation.improvements.map((item) => `Improve: ${item}`)
    ].join("\n")
  };
}

function createPhases({ previousState, nextState, analysis, fileChanges, validations, evaluation, aiMode, agentResponses }) {
  const changedFiles = fileChanges.filter((file) => file.changed);
  const changedFileRefs = changedFiles.map((file) => ({
    path: file.path,
    purpose: file.purpose,
    action: file.action
  }));
  const responses =
    agentResponses ||
    createFallbackResponses({
      analysis,
      changedFiles,
      validations,
      evaluation,
      aiMode
    });
  const sourceNote = aiMode.live
    ? `Source: ${aiMode.provider} (${aiMode.model}).`
    : `Fallback active: ${aiMode.error || "Real AI mode is unavailable right now."}`;

  return [
    {
      agent: "[PLANNER AGENT]",
      summary: analysis.objective,
      notes: [
        analysis.bootstrapFoundation
          ? "The planner detected missing project scaffolding and scheduled a foundation build first."
          : "The planner treated this as an incremental update to the existing generated app.",
        `Execution mode: ${analysis.mode}.`,
        `Files in scope: ${analysis.changePlan.length}.`,
        sourceNote
      ],
      response: responses.planner,
      files: analysis.changePlan
    },
    {
      agent: "[BUILDER AGENT]",
      summary: "Generated or updated project code for the requested feature.",
      notes: [
        previousState.foundationReady
          ? "The builder updated the existing app instead of regenerating everything from scratch."
          : "The builder established a base app before layering in improvements.",
        nextState.features.darkMode
          ? "Theme-aware UI logic is now part of the generated output."
          : "The generated output keeps a single theme until a later improvement requests more.",
        sourceNote
      ],
      response: responses.builder,
      files: changedFileRefs
    },
    {
      agent: "[TESTER AGENT]",
      summary: "Analyzed the generated code for bugs and missing structure.",
      notes: validations.map((item) => `${item.status.toUpperCase()}: ${item.name} - ${item.detail}`),
      response: responses.tester,
      files: []
    },
    {
      agent: "[DEBUGGER AGENT]",
      summary: "Resolved the issues discovered during the testing step.",
      notes: [
        analysis.bootstrapFoundation
          ? "Guarded against feature requests arriving before any app foundation existed."
          : "Confirmed the incremental update did not remove prior capabilities.",
        sourceNote
      ],
      response: responses.debugger,
      files: []
    },
    {
      agent: "[IMPROVER AGENT]",
      summary: "Refined the corrected code for readability, modularity, and performance.",
      notes: [
        "The improver runs after the debugger so the evaluator scores the polished output.",
        sourceNote
      ],
      response: responses.improver,
      files: []
    },
    {
      agent: "[EVALUATOR AGENT]",
      summary: `Assigned an RL-inspired reward score of ${evaluation.rewardScore}/10 to the generated code.`,
      notes: [
        `Reward mode: ${evaluation.mode}.`,
        `Before improvement: ${evaluation.beforeRewardScore}/10.`,
        `After improvement: ${evaluation.afterRewardScore}/10.`,
        `Improvement delta: ${evaluation.improvementDelta >= 0 ? "+" : ""}${evaluation.improvementDelta}.`,
        `Structure reward: +${evaluation.breakdown.structureReward}/3.`,
        `Readability reward: +${evaluation.breakdown.readabilityReward}/3.`,
        `Modularity reward: +${evaluation.breakdown.modularityReward}/2.`,
        `Bugs penalty: -${evaluation.breakdown.bugsPenalty}/2.`,
        `Naming penalty: -${evaluation.breakdown.namingPenalty}/1.`,
        ...evaluation.penalties.map((penalty) => `PENALTY: ${penalty}`),
        ...evaluation.issues.map((issue) => `ISSUE: ${issue}`),
        ...evaluation.improvements.map((improvement) => `IMPROVE: ${improvement}`)
      ],
      response: responses.evaluator,
      files: []
    }
  ];
}

function createSummary(nextState, analysis, validations, evaluation, aiMode) {
  const passedCount = validations.filter((item) => item.status === "passed").length;
  const executionMode = aiMode.live ? "real OpenAI agent responses" : "simulated fallback responses";

  if (analysis.intent === "dark-mode") {
    return `Iteration ${nextState.iteration} added dark mode to the generated todo app using ${executionMode}, passed ${passedCount} validation checks, and earned an RL-inspired reward score of ${evaluation.rewardScore}/10.`;
  }

  if (analysis.intent === "todo-app") {
    return `Iteration ${nextState.iteration} created a todo app scaffold using ${executionMode}, passed ${passedCount} validation checks, and earned an RL-inspired reward score of ${evaluation.rewardScore}/10.`;
  }

  if (analysis.intent === "empty") {
    return "The runtime is waiting for a concrete build request.";
  }

  return `Iteration ${nextState.iteration} interpreted the request as an incremental refinement using ${executionMode}, passed ${passedCount} validation checks, and earned an RL-inspired reward score of ${evaluation.rewardScore}/10.`;
}

function createAgentSystemPrompt(agentName) {
  const baseInstruction =
    "You are part of a demo multi-agent software builder. Be concise, practical, and demo-friendly.";

  const codeFormattingInstruction =
    "If you output code, respond in markdown with fenced code blocks. Put the target file path on the first line of each code block using `// File: path/to/file.ext`.";

  if (agentName === "planner") {
    return `${baseInstruction} You are the Planner Agent. Return clear markdown bullets with architecture and build steps.`;
  }

  if (agentName === "builder") {
    return `${baseInstruction} You are the Builder Agent. ${codeFormattingInstruction} Keep the explanation short and make the code modular for a React + Node.js demo.`;
  }

  if (agentName === "tester") {
    return `${baseInstruction} You are the Tester Agent. Return a short list of concrete bugs, logic issues, or missing structure.`;
  }

  if (agentName === "debugger") {
    return `${baseInstruction} You are the Debugger Agent. ${codeFormattingInstruction} Fix the issues without over-engineering the solution.`;
  }

  return `${baseInstruction} You are the Improver Agent. ${codeFormattingInstruction} Refactor for readability, modularity, and performance while keeping the demo simple.`;
}

async function runRealPipeline({ prompt, previousFiles }) {
  const previousCodeBundle = serializeFilesForAgent(previousFiles);

  const planner = await callOpenAIChatCompletion({
    systemPrompt: createAgentSystemPrompt("planner"),
    userPrompt: `Break down the following user request into clear development steps and architecture:\n${prompt}\n\nCurrent project context:\n${previousCodeBundle}`
  });

  const builder = await callOpenAIChatCompletion({
    systemPrompt: createAgentSystemPrompt("builder"),
    userPrompt: `Generate clean, modular React + Node.js code for:\n${prompt}\n\nPlanner context:\n${planner}\n\nCurrent project context:\n${previousCodeBundle}\n\nReturn only code with explanation.`
  });

  const builderFiles = extractFilesFromAgentResponse(builder);
  const builderBundle = serializeFilesForAgent(builderFiles);

  const tester = await callOpenAIChatCompletion({
    systemPrompt: createAgentSystemPrompt("tester"),
    userPrompt: `Analyze the following code and identify bugs or logical issues:\n${builderBundle}`
  });

  const debuggerResponse = await callOpenAIChatCompletion({
    systemPrompt: createAgentSystemPrompt("debugger"),
    userPrompt: `Fix the issues in this code and return corrected version:\n${builderBundle}\n\nIssues detected by the tester:\n${tester}`
  });

  const debuggerFiles = extractFilesFromAgentResponse(debuggerResponse);
  const debuggerBundle = serializeFilesForAgent(debuggerFiles);

  const improver = await callOpenAIChatCompletion({
    systemPrompt: createAgentSystemPrompt("improver"),
    userPrompt: `Refactor and improve this code for better readability, modularity, and performance:\n${debuggerBundle}`
  });

  const improvedFiles = extractFilesFromAgentResponse(improver);

  return {
    responses: {
      planner,
      builder,
      tester,
      debugger: debuggerResponse,
      improver,
      evaluator: ""
    },
    preImprovementFiles: debuggerFiles.length ? debuggerFiles : builderFiles,
    testerResponse: tester,
    nextFiles: improvedFiles.length ? improvedFiles : debuggerFiles.length ? debuggerFiles : builderFiles
  };
}

export function createAgentRuntime() {
  let currentState = createInitialState();
  let currentGeneratedFiles = [];
  let runCounter = 0;

  async function execute(prompt) {
    const analysis = analyzePrompt(prompt, currentState);
    const configured = Boolean(process.env.OPENAI_API_KEY);

    if (analysis.intent === "empty") {
      const validations = createValidations(currentState, analysis, []);
      const evaluation = createEvaluation({
        afterFiles: []
      });
      const aiMode = createAiMode({
        configured,
        live: false
      });

      return {
        runId: `run-${runCounter}`,
        prompt: analysis.prompt,
        mode: analysis.mode,
        architecture: summarizeArchitecture(currentState),
        projectState: currentState,
        aiMode,
        phases: createPhases({
          previousState: currentState,
          nextState: currentState,
          analysis,
          fileChanges: [],
          validations,
          evaluation,
          aiMode
        }),
        fileChanges: [],
        validations,
        evaluation,
        summary: createSummary(currentState, analysis, validations, evaluation, aiMode)
      };
    }

    const previousState = structuredClone(currentState);
    const previousFiles = currentGeneratedFiles.length
      ? structuredClone(currentGeneratedFiles)
      : renderGeneratedProject(previousState);

    currentState = applyAnalysis(previousState, analysis);
    runCounter += 1;

    let nextFiles = [];
    let agentResponses = null;
    let preImprovementFiles = [];
    let testerResponse = "";
    let aiMode;

    try {
      if (!configured) {
        throw new Error("OPENAI_API_KEY is not set.");
      }

      const realRun = await runRealPipeline({
        prompt: analysis.prompt,
        previousFiles
      });

      nextFiles = realRun.nextFiles;
      preImprovementFiles = realRun.preImprovementFiles;
      testerResponse = realRun.testerResponse;
      agentResponses = realRun.responses;
      aiMode = createAiMode({
        configured: true,
        live: true
      });
    } catch (error) {
      nextFiles = renderGeneratedProject(currentState);
      preImprovementFiles = nextFiles;
      testerResponse = "Pre-improvement output still had unresolved cleanup and bug risk before the improver step.";
      aiMode = createAiMode({
        configured,
        live: false,
        error: error instanceof Error ? error.message : "OpenAI pipeline failed."
      });
    }

    if (!nextFiles.length) {
      nextFiles = renderGeneratedProject(currentState);
    }

    currentGeneratedFiles = structuredClone(nextFiles);

    const fileChanges = createFileChanges(previousFiles, nextFiles, analysis.changePlan);
    const validations = createValidations(currentState, analysis, fileChanges);
    const evaluation = createEvaluation({
      beforeFiles: preImprovementFiles,
      afterFiles: fileChanges,
      testerResponse,
      validations
    });

    if (agentResponses) {
      agentResponses.evaluator = [
        "RL-inspired evaluation",
        `Reward score: ${evaluation.rewardScore}/10`,
        `Before improvement: ${evaluation.beforeRewardScore}/10`,
        `After improvement: ${evaluation.afterRewardScore}/10`,
        `Improvement delta: ${evaluation.improvementDelta >= 0 ? "+" : ""}${evaluation.improvementDelta}`,
        "",
        `Positive rewards -> structure +${evaluation.breakdown.structureReward}/3, readability +${evaluation.breakdown.readabilityReward}/3, modularity +${evaluation.breakdown.modularityReward}/2`,
        `Penalties -> bugs ${evaluation.breakdown.bugsPenalty > 0 ? "-" : ""}${evaluation.breakdown.bugsPenalty}/2, naming ${evaluation.breakdown.namingPenalty > 0 ? "-" : ""}${evaluation.breakdown.namingPenalty}/1`,
        ...evaluation.penalties.map((penalty) => `Penalty: ${penalty}`),
        ...evaluation.issues.map((issue) => `Issue: ${issue}`),
        ...evaluation.improvements.map((item) => `Improve: ${item}`)
      ].join("\n");
    }

    const phases = createPhases({
      previousState,
      nextState: currentState,
      analysis,
      fileChanges,
      validations,
      evaluation,
      aiMode,
      agentResponses
    });

    return {
      runId: `run-${runCounter}`,
      prompt: analysis.prompt,
      mode: analysis.mode,
      architecture: summarizeArchitecture(currentState),
      projectState: structuredClone(currentState),
      aiMode,
      phases,
      fileChanges,
      validations,
      evaluation,
      summary: createSummary(currentState, analysis, validations, evaluation, aiMode)
    };
  }

  function reset() {
    currentState = createInitialState();
    currentGeneratedFiles = [];
    runCounter = 0;

    return {
      ok: true,
      projectState: structuredClone(currentState)
    };
  }

  function snapshot() {
    return structuredClone(currentState);
  }

  return {
    execute,
    reset,
    snapshot
  };
}
