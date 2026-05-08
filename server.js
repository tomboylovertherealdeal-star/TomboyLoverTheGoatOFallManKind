/**
 * NVIDIA NIM → OpenAI-Compatible Proxy Server
 * Works with Janitor AI, SillyTavern, and any OpenAI-compatible client.
 *
 * Usage:
 *   NVIDIA_API_KEY=your_key node server.js
 *
 * Then in Janitor AI, set your API base URL to:
 *   http://localhost:3000/v1
 */

import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3000;
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;

// NVIDIA NIM base URL (OpenAI-compatible endpoint)
const NIM_BASE_URL =
  process.env.NIM_BASE_URL || "https://integrate.api.nvidia.com/v1";

// Default model to use if none specified by the client
const DEFAULT_MODEL =
  process.env.DEFAULT_MODEL || "meta/llama-3.1-70b-instruct";

// ─── Middleware ────────────────────────────────────────────────────────────────

// Wide-open CORS so browser-based clients (like Janitor AI) can reach the proxy
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "10mb" }));

// ─── Request Logger ────────────────────────────────────────────────────────────

app.use((req, _res, next) => {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${req.method} ${req.path}`);
  next();
});

// ─── Health / root ─────────────────────────────────────────────────────────────

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "NVIDIA NIM Proxy is running",
    nim_base: NIM_BASE_URL,
    default_model: DEFAULT_MODEL,
    endpoints: ["/v1/models", "/v1/chat/completions"],
  });
});

// ─── /v1/models ───────────────────────────────────────────────────────────────
// Janitor AI calls this to populate the model dropdown.
// We return a curated list of popular NIM models.

const NIM_MODELS = [
  "meta/llama-3.1-8b-instruct",
  "meta/llama-3.1-70b-instruct",
  "meta/llama-3.1-405b-instruct",
  "meta/llama-3.3-70b-instruct",
  "mistralai/mistral-7b-instruct-v0.3",
  "mistralai/mixtral-8x7b-instruct-v0.1",
  "mistralai/mixtral-8x22b-instruct-v0.1",
  "mistralai/mistral-large-2-instruct",
  "google/gemma-2-9b-it",
  "google/gemma-2-27b-it",
  "nvidia/nemotron-4-340b-instruct",
  "microsoft/phi-3-mini-128k-instruct",
  "microsoft/phi-3-medium-128k-instruct",
];

app.get("/v1/models", (_req, res) => {
  const now = Math.floor(Date.now() / 1000);
  res.json({
    object: "list",
    data: NIM_MODELS.map((id) => ({
      id,
      object: "model",
      created: now,
      owned_by: id.split("/")[0],
    })),
  });
});

// ─── /v1/chat/completions ─────────────────────────────────────────────────────

app.post("/v1/chat/completions", async (req, res) => {
  if (!NVIDIA_API_KEY) {
    return res.status(500).json({
      error: {
        message:
          "NVIDIA_API_KEY environment variable is not set. " +
          "Start the server with: NVIDIA_API_KEY=your_key node server.js",
        type: "configuration_error",
      },
    });
  }

  const body = req.body;

  // Fall back to default model if client sends an unknown/empty one
  if (!body.model || body.model === "gpt-3.5-turbo" || body.model === "gpt-4") {
    console.log(
      `  ↳ Replacing model "${body.model}" with default: ${DEFAULT_MODEL}`
    );
    body.model = DEFAULT_MODEL;
  }

  const isStream = body.stream === true;

  console.log(`  ↳ model=${body.model}  stream=${isStream}`);

  try {
    const nimRes = await fetch(`${NIM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${NVIDIA_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    // ── Streaming ──────────────────────────────────────────────────────────────
    if (isStream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no"); // nginx hint

      if (!nimRes.ok) {
        const errText = await nimRes.text();
        console.error(`  ✗ NIM error ${nimRes.status}: ${errText}`);
        res.write(
          `data: ${JSON.stringify({ error: { message: errText, status: nimRes.status } })}\n\n`
        );
        return res.end();
      }

      // Pipe NIM's SSE stream straight through
      nimRes.body.on("data", (chunk) => res.write(chunk));
      nimRes.body.on("end", () => res.end());
      nimRes.body.on("error", (err) => {
        console.error("  ✗ Stream error:", err.message);
        res.end();
      });

      // Abort upstream if client disconnects
      req.on("close", () => nimRes.body.destroy());
      return;
    }

    // ── Non-streaming ──────────────────────────────────────────────────────────
    const nimJson = await nimRes.json();

    if (!nimRes.ok) {
      console.error(`  ✗ NIM error ${nimRes.status}:`, nimJson);
      return res.status(nimRes.status).json({
        error: nimJson.error || { message: "Upstream NIM API error", status: nimRes.status },
      });
    }

    return res.json(nimJson);
  } catch (err) {
    console.error("  ✗ Proxy fetch error:", err.message);
    return res.status(502).json({
      error: {
        message: `Proxy could not reach NVIDIA NIM: ${err.message}`,
        type: "proxy_error",
      },
    });
  }
});

// ─── 404 catch-all ────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({
    error: { message: `Route not found: ${req.method} ${req.path}` },
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log("╔══════════════════════════════════════════════════╗");
  console.log("║       NVIDIA NIM OpenAI-Compatible Proxy         ║");
  console.log("╚══════════════════════════════════════════════════╝");
  console.log(`  Listening  : http://localhost:${PORT}`);
  console.log(`  NIM target : ${NIM_BASE_URL}`);
  console.log(`  Default model: ${DEFAULT_MODEL}`);
  console.log(`  API Key    : ${NVIDIA_API_KEY ? "✓ set" : "✗ MISSING – set NVIDIA_API_KEY"}`);
  console.log("");
  console.log("  Janitor AI base URL → http://localhost:3000/v1");
  console.log("────────────────────────────────────────────────────");
});
