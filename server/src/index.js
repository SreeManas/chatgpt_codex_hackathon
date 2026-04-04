import cors from "cors";
import express from "express";
import { createAgentRuntime } from "./agentRuntime.js";

const app = express();
const runtime = createAgentRuntime();
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    projectState: runtime.snapshot()
  });
});

app.post("/api/agent-loop", async (request, response) => {
  try {
    const prompt = typeof request.body?.prompt === "string" ? request.body.prompt : "";
    const result = await runtime.execute(prompt);
    response.json(result);
  } catch (error) {
    response.status(500).json({
      message: error instanceof Error ? error.message : "Agent loop failed."
    });
  }
});

app.post("/api/reset", (_request, response) => {
  response.json(runtime.reset());
});

app.listen(port, () => {
  console.log(`Self-Improving AI Builder API listening on http://localhost:${port}`);
});
