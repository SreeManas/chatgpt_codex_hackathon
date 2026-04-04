function normalizePath(path = "") {
  return path
    .trim()
    .replace(/^\.?\//, "")
    .replace(/^client\//, "");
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

function inferLanguage(path = "", fallback = "txt") {
  if (path.endsWith(".js")) {
    return "js";
  }

  if (path.endsWith(".ts")) {
    return "ts";
  }

  if (path.endsWith(".jsx")) {
    return "jsx";
  }

  if (path.endsWith(".tsx")) {
    return "tsx";
  }

  if (path.endsWith(".css")) {
    return "css";
  }

  if (path.endsWith(".html")) {
    return "html";
  }

  return fallback;
}

function isFrontendFile(file) {
  return (
    file.path?.startsWith("src/") &&
    [".js", ".ts", ".jsx", ".tsx", ".css", ".html"].some((extension) => file.path.endsWith(extension))
  );
}

function parseBuilderResponseFiles(builderResponse = "") {
  const files = [];
  const codeFencePattern = /```([a-zA-Z0-9+-]*)\n([\s\S]*?)```/g;
  let match;
  let index = 0;

  while ((match = codeFencePattern.exec(builderResponse)) !== null) {
    const parsed = parsePathHeader(match[2]);
    const path = parsed.path || `src/generated-preview-${index}.${match[1] || "txt"}`;
    const language = inferLanguage(path, (match[1] || "txt").toLowerCase());

    files.push({
      path,
      language,
      content: parsed.content || match[2].trim()
    });

    index += 1;
  }

  return files.filter(isFrontendFile);
}

function dedupeFiles(files) {
  const map = new Map();

  for (const file of files) {
    if (!file?.path || !file?.content) {
      continue;
    }

    map.set(file.path, file);
  }

  return Array.from(map.values());
}

function getPreviewFiles(result) {
  const builderPhase = result?.phases?.find((phase) => phase.agent === "[BUILDER AGENT]");
  const builderFiles = parseBuilderResponseFiles(builderPhase?.response || "");
  const generatedFiles = (result?.fileChanges || [])
    .filter(isFrontendFile)
    .map((file) => ({
      path: file.path,
      language: file.language || inferLanguage(file.path),
      content: file.content
    }));

  return {
    files: dedupeFiles([...builderFiles, ...generatedFiles]),
    hasBuilderCode: builderFiles.length > 0,
    builderResponse: builderPhase?.response || ""
  };
}

function extractReturnedMarkup(content = "") {
  const directHtmlMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

  if (directHtmlMatch) {
    return directHtmlMatch[1].trim();
  }

  const returnStartMatch = content.match(/return\s*\(/m);

  if (returnStartMatch?.index !== undefined) {
    const openParenIndex = content.indexOf("(", returnStartMatch.index);
    let depth = 1;

    for (let index = openParenIndex + 1; index < content.length; index += 1) {
      const character = content[index];

      if (character === "(") {
        depth += 1;
      }

      if (character === ")") {
        depth -= 1;

        if (depth === 0) {
          return content.slice(openParenIndex + 1, index).trim();
        }
      }
    }
  }

  const jsxRootMatch = content.match(/<main[\s\S]*<\/main>/m) || content.match(/<div[\s\S]*<\/div>/m);

  if (jsxRootMatch) {
    return jsxRootMatch[0].trim();
  }

  return "";
}

function extractComponentName(path = "") {
  return path.split("/").pop()?.replace(/\.[^.]+$/, "") || "";
}

function consumeBalancedJsxExpression(str, start) {
  if (start >= str.length || str[start] !== "{") {
    return -1;
  }

  let i = start + 1;
  let depth = 1;
  let quote = null;
  let escape = false;

  while (i < str.length && depth > 0) {
    const c = str[i];

    if (quote === "`") {
      if (escape) {
        escape = false;
        i += 1;
        continue;
      }
      if (c === "\\") {
        escape = true;
        i += 1;
        continue;
      }
      if (c === "`") {
        quote = null;
        i += 1;
        continue;
      }
      if (c === "$" && str[i + 1] === "{") {
        depth += 1;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }

    if (quote === "'" || quote === '"') {
      if (escape) {
        escape = false;
        i += 1;
        continue;
      }
      if (c === "\\") {
        escape = true;
        i += 1;
        continue;
      }
      if (c === quote) {
        quote = null;
      }
      i += 1;
      continue;
    }

    if (c === "'" || c === '"') {
      quote = c;
      i += 1;
      continue;
    }
    if (c === "`") {
      quote = "`";
      i += 1;
      continue;
    }
    if (c === "{") {
      depth += 1;
      i += 1;
      continue;
    }
    if (c === "}") {
      depth -= 1;
      i += 1;
      continue;
    }
    i += 1;
  }

  return depth === 0 ? i : -1;
}

function stripJsxAttributeExpressions(markup) {
  const attrPattern = /\s[A-Za-z][a-zA-Z0-9-]*\s*=\s*\{/g;
  let result = "";
  let last = 0;
  let match;

  while ((match = attrPattern.exec(markup)) !== null) {
    const braceIndex = match.index + match[0].length - 1;
    if (markup[braceIndex] !== "{") {
      continue;
    }

    const end = consumeBalancedJsxExpression(markup, braceIndex);
    if (end === -1) {
      attrPattern.lastIndex = match.index + 1;
      continue;
    }

    result += markup.slice(last, match.index);
    last = end;
    attrPattern.lastIndex = last;
  }

  return result + markup.slice(last);
}

function replaceMapBlocks(markup = "") {
  return markup.replace(
    /\{\s*[A-Za-z0-9_$.]+\s*\.map\(\((\w+)\)\s*=>\s*\(([\s\S]*?)\)\s*\)\s*\}/g,
    (_match, itemName, innerMarkup) => {
      const examples = [
        { title: "Review planner output", id: "item-1", done: "checked" },
        { title: "Ship builder changes", id: "item-2", done: "" },
        { title: "Validate preview rendering", id: "item-3", done: "" }
      ];

      return examples
        .map((example) =>
          innerMarkup
            .replaceAll(new RegExp(`\\{\\s*${itemName}\\.title\\s*\\}`, "g"), example.title)
            .replaceAll(new RegExp(`\\{\\s*${itemName}\\.id\\s*\\}`, "g"), example.id)
            .replaceAll(new RegExp(`checked=\\{\\s*${itemName}\\.done\\s*\\}`, "g"), example.done ? "checked" : "")
        )
        .join("\n");
    }
  );
}

function simplifyExpression(expression = "") {
  const trimmed = expression.trim();

  if (!trimmed) {
    return "";
  }

  const ternaryStringMatch = trimmed.match(/["']([^"']+)["']\s*:\s*["']([^"']+)["']/);

  if (ternaryStringMatch) {
    return ternaryStringMatch[1];
  }

  if (trimmed.includes("pendingCount")) {
    return "2";
  }

  if (trimmed.includes("todos.length")) {
    return "3";
  }

  if (trimmed.includes(".title")) {
    return "Preview item";
  }

  if (trimmed.includes("theme")) {
    return "Dark";
  }

  if (trimmed.includes("draft")) {
    return "";
  }

  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }

  return "Preview";
}

function simplifyRemainingCurlyBlocks(markup) {
  let out = "";

  for (let i = 0; i < markup.length; i += 1) {
    if (markup[i] === "{") {
      const end = consumeBalancedJsxExpression(markup, i);
      if (end !== -1) {
        const inner = markup.slice(i + 1, end - 1);
        out += simplifyExpression(inner);
        i = end - 1;
        continue;
      }
    }
    out += markup[i];
  }

  return out;
}

function markupLooksLikeLeakedJsx(markup) {
  if (!markup) {
    return false;
  }

  return (
    /=>/.test(markup) ||
    /\b(?:const|let|var|function|return)\b/.test(markup) ||
    /\)\s*\}\s*\)/.test(markup) ||
    /\w+\([^)]*\)\s*\}\s*[^\s<]/.test(markup)
  );
}

function sanitizeMarkup(markup = "") {
  let result = markup
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<>|<\/>/g, "")
    .replace(/className=/g, "class=")
    .replace(/htmlFor=/g, "for=");

  result = stripJsxAttributeExpressions(result);
  result = simplifyRemainingCurlyBlocks(result);

  return result
    .replace(/<([A-Z][A-Za-z0-9]*)\b[^>]*\/>/g, '<div class="preview-component">$1</div>')
    .replace(/<\/?([A-Z][A-Za-z0-9]*)\b[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

function stripMarkup(value = "") {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/\{[^}]+\}/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function collectMatches(text = "", pattern) {
  const values = [];

  for (const match of text.matchAll(pattern)) {
    const cleaned = stripMarkup(match[1] || "");

    if (cleaned) {
      values.push(cleaned);
    }
  }

  return Array.from(new Set(values));
}

function extractUiSignals(files, builderResponse = "") {
  const combinedText = [builderResponse, ...files.map((file) => file.content)].join("\n\n");
  const headings = collectMatches(combinedText, /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi);
  const paragraphs = collectMatches(combinedText, /<p[^>]*>([\s\S]*?)<\/p>/gi);
  const labels = collectMatches(combinedText, /<label[^>]*>([\s\S]*?)<\/label>/gi);
  const buttons = collectMatches(combinedText, /<button[^>]*>([\s\S]*?)<\/button>/gi);
  const placeholders = collectMatches(combinedText, /placeholder=["']([^"']+)["']/gi);
  const spans = collectMatches(combinedText, /<span[^>]*>([\s\S]*?)<\/span>/gi).filter((entry) => entry.length < 28);
  const listItems = collectMatches(combinedText, /<li[^>]*>([\s\S]*?)<\/li>/gi);

  const fallbackHeading =
    headings[0] ||
    buttons[0] ||
    labels[0] ||
    "Generated Interface";
  const fallbackSubheading =
    paragraphs[0] ||
    placeholders[0] ||
    "Visual summary built from the latest generated frontend output.";
  const actionButtons = (buttons.length ? buttons : ["Primary Action", "Secondary Action"]).slice(0, 3);
  const formFields = (placeholders.length ? placeholders : ["Enter value", "Describe request"]).slice(0, 3);
  const statLabels = (spans.length ? spans : ["Planner", "Builder", "Evaluator"]).slice(0, 4);
  const highlights = (listItems.length ? listItems : paragraphs.slice(1)).slice(0, 4);

  return {
    heading: fallbackHeading,
    subheading: fallbackSubheading,
    actionButtons,
    formFields,
    statLabels,
    highlights
  };
}

function buildSimplifiedPreviewMarkup(files, builderResponse = "", reason = "Complex output detected.") {
  const signals = extractUiSignals(files, builderResponse);
  const statsMarkup = signals.statLabels
    .map(
      (label, index) => `
        <article class="mock-stat-card">
          <span>${label}</span>
          <strong>${index + 1}</strong>
        </article>
      `
    )
    .join("");
  const fieldsMarkup = signals.formFields
    .map(
      (placeholder) => `
        <label class="mock-field">
          <span>${placeholder}</span>
          <input type="text" placeholder="${placeholder}" />
        </label>
      `
    )
    .join("");
  const buttonsMarkup = signals.actionButtons
    .map((label, index) => `<button class="${index === 0 ? "mock-primary-button" : "mock-secondary-button"}">${label}</button>`)
    .join("");
  const highlightsMarkup = signals.highlights.length
    ? signals.highlights.map((item) => `<li>${item}</li>`).join("")
    : "<li>UI structure was inferred from the generated code.</li><li>Interactive behavior is intentionally simplified for safety.</li>";

  return `
    <main class="mock-shell">
      <section class="mock-hero">
        <div>
          <p class="mock-eyebrow">Simplified Preview Mode</p>
          <h1>${signals.heading}</h1>
          <p class="mock-copy">${signals.subheading}</p>
        </div>
        <div class="mock-status-card">
          <span>Preview Mode</span>
          <strong>Simplified</strong>
          <p>${reason}</p>
        </div>
      </section>

      <section class="mock-stats">
        ${statsMarkup}
      </section>

      <section class="mock-form-card">
        <div class="mock-form-grid">
          ${fieldsMarkup}
        </div>
        <div class="mock-action-row">
          ${buttonsMarkup}
        </div>
      </section>

      <section class="mock-list-card">
        <h2>UI Highlights</h2>
        <ul>
          ${highlightsMarkup}
        </ul>
      </section>
    </main>
  `.trim();
}

function inlineComponents(markup, componentMap) {
  let currentMarkup = markup;
  let updated = true;
  let iterations = 0;

  while (updated && iterations < 6) {
    updated = false;

    for (const [name, componentMarkup] of componentMap.entries()) {
      const selfClosingPattern = new RegExp(`<${name}\\b[^>]*/>`, "g");
      const wrappedPattern = new RegExp(`<${name}\\b[^>]*>[\\s\\S]*?<\\/${name}>`, "g");

      if (selfClosingPattern.test(currentMarkup) || wrappedPattern.test(currentMarkup)) {
        currentMarkup = currentMarkup
          .replace(selfClosingPattern, componentMarkup)
          .replace(wrappedPattern, componentMarkup);
        updated = true;
      }
    }

    iterations += 1;
  }

  return currentMarkup;
}

function buildPreviewMarkup(files) {
  const htmlFile = files.find((file) => file.path.endsWith(".html"));

  if (htmlFile) {
    return {
      markup: sanitizeMarkup(extractReturnedMarkup(htmlFile.content) || htmlFile.content),
      styles: "",
      simplified: false
    };
  }

  const appFile =
    files.find((file) => file.path === "src/App.jsx") ||
    files.find((file) => file.path === "src/App.tsx") ||
    files.find((file) => file.path === "src/App.js") ||
    files.find((file) => file.path === "src/App.ts") ||
    files.find((file) => file.path.endsWith("/App.jsx")) ||
    files.find((file) => file.path.endsWith("/App.tsx")) ||
    files.find((file) => file.path.endsWith("/App.js")) ||
    files.find((file) => file.path.endsWith("/App.ts"));

  if (!appFile) {
    return {
      markup: "",
      styles: "",
      simplified: true
    };
  }

  const componentMap = new Map();

  for (const file of files.filter((entry) => entry.path.includes("/components/"))) {
    const componentMarkup = replaceMapBlocks(extractReturnedMarkup(file.content));

    if (componentMarkup) {
      componentMap.set(extractComponentName(file.path), componentMarkup);
    }
  }

  const appMarkup = replaceMapBlocks(extractReturnedMarkup(appFile.content));
  const inlinedMarkup = inlineComponents(appMarkup, componentMap);
  const expandedMarkup = replaceMapBlocks(inlinedMarkup);
  let markup = sanitizeMarkup(expandedMarkup);

  if (markupLooksLikeLeakedJsx(markup)) {
    markup = "";
  }

  const styles = files
    .filter((file) => file.path.endsWith(".css"))
    .map((file) => file.content)
    .join("\n\n");

  return {
    markup,
    styles,
    simplified: false
  };
}

function buildPreviewDocument({ markup, styles }) {
  const safeMarkup = markup || '<div class="preview-empty">Simplified preview is ready.</div>';
  const safeStyles = styles || "";

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      :root {
        color-scheme: light;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        background: linear-gradient(180deg, #f8fafc, #eef2ff);
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #0f172a;
      }

      .preview-canvas {
        min-height: 100vh;
        padding: 1.25rem;
      }

      .preview-note {
        margin: 0 0 1rem;
        font-size: 0.78rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #0f766e;
      }

      .preview-empty,
      .preview-component {
        border: 1px dashed rgba(15, 23, 42, 0.18);
        border-radius: 1rem;
        background: rgba(255, 255, 255, 0.88);
        padding: 1rem;
        color: #475569;
      }

      .mock-shell {
        display: grid;
        gap: 1rem;
      }

      .mock-hero,
      .mock-form-card,
      .mock-list-card,
      .mock-stat-card,
      .mock-status-card {
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 1.25rem;
        background: rgba(255, 255, 255, 0.92);
        box-shadow: 0 20px 60px rgba(15, 23, 42, 0.08);
      }

      .mock-hero {
        display: grid;
        grid-template-columns: 1.6fr 0.9fr;
        gap: 1rem;
        padding: 1.25rem;
      }

      .mock-eyebrow {
        margin: 0 0 0.5rem;
        font-size: 0.78rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #0f766e;
      }

      .mock-hero h1,
      .mock-list-card h2 {
        margin: 0;
      }

      .mock-copy,
      .mock-status-card p,
      .mock-field span,
      .mock-stat-card span,
      .mock-list-card li {
        color: #475569;
      }

      .mock-status-card,
      .mock-list-card,
      .mock-form-card {
        padding: 1rem;
      }

      .mock-status-card strong,
      .mock-stat-card strong {
        display: block;
        margin-top: 0.25rem;
        font-size: 1.3rem;
      }

      .mock-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 0.75rem;
      }

      .mock-stat-card {
        padding: 0.95rem;
      }

      .mock-form-grid {
        display: grid;
        gap: 0.75rem;
      }

      .mock-field {
        display: grid;
        gap: 0.35rem;
      }

      .mock-field input {
        border: 1px solid rgba(15, 23, 42, 0.12);
        border-radius: 0.9rem;
        padding: 0.85rem 1rem;
        background: white;
      }

      .mock-action-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-top: 1rem;
      }

      .mock-primary-button,
      .mock-secondary-button {
        border-radius: 999px;
        padding: 0.8rem 1rem;
        border: 1px solid transparent;
      }

      .mock-primary-button {
        background: linear-gradient(135deg, #0f766e, #0f766e);
        color: white;
      }

      .mock-secondary-button {
        background: rgba(15, 118, 110, 0.1);
        color: #0f766e;
        border-color: rgba(15, 118, 110, 0.18);
      }

      .mock-list-card ul {
        margin: 0.85rem 0 0;
        padding-left: 1rem;
      }

      @media (max-width: 680px) {
        .mock-hero {
          grid-template-columns: 1fr;
        }
      }

      button,
      input,
      textarea,
      select {
        pointer-events: none;
      }

      ${safeStyles}
    </style>
  </head>
  <body>
    <div class="preview-canvas">
      <p class="preview-note">Preview is a simplified rendering of generated UI</p>
      <div id="root"></div>
    </div>

    <script>
      const root = document.getElementById("root");
      root.innerHTML = ${JSON.stringify(safeMarkup)};
    </script>
  </body>
</html>
  `.trim();
}

export function buildLivePreview(result) {
  if (!result) {
    const placeholderMarkup = buildSimplifiedPreviewMarkup(
      [],
      "",
      "Waiting for the next agent run to generate a UI."
    );

    return {
      status: "Simplified Preview Mode",
      source: "Preview helper",
      message: "Simplified Preview Mode",
      srcDoc: buildPreviewDocument({
        markup: placeholderMarkup,
        styles: ""
      })
    };
  }

  const { files, hasBuilderCode, builderResponse } = getPreviewFiles(result);

  if (!files.length) {
    const fallbackMarkup = buildSimplifiedPreviewMarkup(
      [],
      builderResponse,
      "No direct UI files were found, so the preview was inferred from the latest output."
    );

    return {
      status: "Simplified Preview Mode",
      source: hasBuilderCode ? "Builder output" : "Preview helper",
      message: "Simplified Preview Mode",
      srcDoc: buildPreviewDocument({
        markup: fallbackMarkup,
        styles: ""
      })
    };
  }

  const previewSource = buildPreviewMarkup(files);

  if (!previewSource.markup) {
    const fallbackMarkup = buildSimplifiedPreviewMarkup(
      files,
      builderResponse,
      "Complex output was reduced to a simplified visual mock UI."
    );

    return {
      status: "Simplified Preview Mode",
      source: hasBuilderCode ? "Builder output" : "Generated files",
      message: "Simplified Preview Mode",
      srcDoc: buildPreviewDocument({
        markup: fallbackMarkup,
        styles: previewSource.styles
      })
    };
  }

  const simplifiedMarkup =
    previewSource.simplified || !/<(main|section|div|form|button|input|article|label)/i.test(previewSource.markup)
      ? buildSimplifiedPreviewMarkup(
          files,
          builderResponse,
          "Complex output was reduced to a simplified visual mock UI."
        )
      : "";

  return {
    status: simplifiedMarkup ? "Simplified Preview Mode" : "Ready",
    source: hasBuilderCode ? "Builder output" : "Generated files",
    message: hasBuilderCode
      ? "Live Preview (AI Generated UI)"
      : "Live Preview (generated files fallback)",
    srcDoc: buildPreviewDocument({
      markup: simplifiedMarkup || previewSource.markup,
      styles: previewSource.styles
    })
  };
}
