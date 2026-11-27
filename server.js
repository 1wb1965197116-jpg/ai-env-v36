const express = require("express");

const app = express();
const PORT = Number(process.env.PORT || 10000);

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

app.get("/health", (_req, res) => res.status(200).json({
  ok: true,
  service: "ai-env-v36",
  mode: "rule-based-demo"
}));

// This endpoint is a rule-based configuration checker, not a connected AI model.
app.post("/analyze", (req, res) => {
  const input = typeof req.body?.input === "string" ? req.body.input.trim() : "";
  if (!input) return res.status(400).json({ error: "Provide configuration text to analyze." });
  if (input.length > 12000) return res.status(413).json({ error: "Input is too long." });

  const result = { issues: [], suggestions: [] };
  const lower = input.toLowerCase();

  if (lower.includes("mongodb")) {
    if (!input.includes("mongodb+srv://") && !input.includes("mongodb://")) {
      result.issues.push("MongoDB URI format was not recognized.");
      result.suggestions.push("Use a valid mongodb:// or mongodb+srv:// connection string.");
    } else {
      result.suggestions.push("MongoDB URI format detected; credentials and connectivity are not verified.");
    }
  }
  if (lower.includes("supabase") && !lower.includes("anon")) {
    result.issues.push("No Supabase anon/public key label was detected.");
    result.suggestions.push("Configure the correct public client key in the client and keep service-role keys server-side.");
  }
  if (lower.includes("render")) result.suggestions.push("Render deployment configuration detected.");

  if (!result.issues.length && !result.suggestions.length) {
    result.suggestions.push("No supported configuration patterns were detected. This demo does not run a full security audit.");
  }
  res.json(result);
});

app.post("/generate", (req, res) => {
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "app";
  const name = rawName.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 50) || "app";
  const quotedName = JSON.stringify(name);

  res.json({
    server: `const express = require("express");
const app = express();
app.get("/", (_req, res) => res.send(${quotedName} + " running"));
app.get("/health", (_req, res) => res.json({ ok: true }));
app.listen(Number(process.env.PORT || 10000), "0.0.0.0");
`,
    env: "NODE_ENV=production\nPORT=10000",
    render: `services:
  - type: web
    name: ${name.toLowerCase()}
    runtime: node
    buildCommand: npm install
    startCommand: node server.js
    healthCheckPath: /health
`
  });
});

app.listen(PORT, "0.0.0.0", () => console.log("AI Env V36 demo listening on " + PORT));
