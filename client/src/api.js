async function parseResponse(response) {
  if (response.ok) {
    return response.json();
  }

  let message = "Request failed.";

  try {
    const payload = await response.json();
    message = payload.message || message;
  } catch {
    message = response.statusText || message;
  }

  throw new Error(message);
}

export async function runAgentLoop(prompt) {
  const response = await fetch("/api/agent-loop", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ prompt })
  });

  return parseResponse(response);
}

export async function resetRuntime() {
  const response = await fetch("/api/reset", {
    method: "POST"
  });

  return parseResponse(response);
}

