const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();
const mongoose = require("./db");

const auth = require("../routes/auth");
const env = require("../routes/env");
const app = express();
const PORT = Number(process.env.PORT || 10000);

app.disable("x-powered-by");
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",").map(value => value.trim()) : false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "../public")));

app.get("/health", (_req, res) => res.status(200).json({
  ok: true,
  service: "ai-env-v36",
  database: mongoose.connection.readyState === 1 ? "connected" : "not_connected"
}));
app.get("/", (_req, res) => res.json({ name: "AI Env V36", status: "online", health: "/health" }));
app.use("/auth", auth);
app.use("/env", env);

app.use((err, _req, res, _next) => {
  console.error("Request error:", err.message);
  res.status(400).json({ error: "Invalid request." });
});

app.listen(PORT, "0.0.0.0", () => console.log("AI Env V36 listening on " + PORT));
