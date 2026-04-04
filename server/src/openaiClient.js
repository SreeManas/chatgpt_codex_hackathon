export const OPENAI_CHAT_COMPLETIONS_MODEL = "gpt-4o-mini";

function extractErrorMessage(payload) {
  if (payload?.error?.message) {
    return payload.error.message;
  }

  return "OpenAI API request failed.";
}

export async function callOpenAIChatCompletion({ systemPrompt, userPrompt }) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: OPENAI_CHAT_COMPLETIONS_MODEL,
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: userPrompt
        }
      ]
    })
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(extractErrorMessage(payload));
  }

  const content = payload?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OpenAI API returned an empty response.");
  }

  return content.trim();
}

