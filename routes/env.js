const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Project = require("../models/Project");

const router = express.Router();

function authenticate(req, res, next) {
  const secret = process.env.JWT_SECRET || "";
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (secret.length < 32 || !token) return res.status(401).json({ error: "A valid authenticated session is required." });
  try {
    req.user = jwt.verify(token, secret);
    if (!req.user?.id) return res.status(401).json({ error: "Invalid session." });
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session." });
  }
}

function encryptionKey() {
  const value = process.env.ENV_ENCRYPTION_KEY || "";
  if (!/^[a-fA-F0-9]{64}$/.test(value)) throw new Error("ENV_ENCRYPTION_KEY must be a 64-character hexadecimal key.");
  return Buffer.from(value, "hex");
}

function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { version: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: encrypted.toString("base64") };
}

function decrypt(record) {
  if (!record || record.version !== 1) throw new Error("Stored encrypted environment format is invalid.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(record.iv, "base64"));
  decipher.setAuthTag(Buffer.from(record.tag, "base64"));
  const raw = Buffer.concat([decipher.update(Buffer.from(record.data, "base64")), decipher.final()]).toString("utf8");
  return JSON.parse(raw);
}

router.use(authenticate);

router.post("/save", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const env = req.body?.env;
  if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(name) || !env || typeof env !== "object" || Array.isArray(env)) {
    return res.status(400).json({ error: "Provide a valid project name and environment object." });
  }
  const entries = Object.entries(env);
  if (!entries.length || entries.length > 50 || entries.some(([key, value]) =>
    !/^[A-Z][A-Z0-9_]{0,63}$/.test(key) || typeof value !== "string" || value.length > 4000)) {
    return res.status(400).json({ error: "Environment must contain up to 50 valid key/string-value pairs." });
  }
  try {
    const encrypted = encrypt(Object.fromEntries(entries));
    await Project.findOneAndUpdate(
      { userId: String(req.user.id), name },
      { $set: { env: encrypted }, $setOnInsert: { versions: [] } },
      { upsert: true, new: true, runValidators: true }
    );
    res.json({ status: "saved_encrypted", name, variableCount: entries.length });
  } catch (error) {
    res.status(503).json({ error: error.message.includes("ENV_ENCRYPTION_KEY") ? error.message : "Unable to save encrypted environment." });
  }
});

router.get("/:name", async (req, res) => {
  try {
    const project = await Project.findOne({ userId: String(req.user.id), name: req.params.name });
    if (!project) return res.status(404).json({ error: "Project not found." });
    res.json({ name: project.name, env: decrypt(project.env) });
  } catch (error) {
    res.status(503).json({ error: error.message.includes("ENV_ENCRYPTION_KEY") ? error.message : "Unable to decrypt environment." });
  }
});

router.post("/:name/version", async (req, res) => {
  try {
    const project = await Project.findOne({ userId: String(req.user.id), name: req.params.name });
    if (!project) return res.status(404).json({ error: "Project not found." });
    project.versions.push(project.env);
    await project.save();
    res.json({ status: "encrypted_version_saved", count: project.versions.length });
  } catch {
    res.status(503).json({ error: "Unable to save encrypted version." });
  }
});

router.post("/:name/rollback", async (req, res) => {
  try {
    const project = await Project.findOne({ userId: String(req.user.id), name: req.params.name });
    if (!project) return res.status(404).json({ error: "Project not found." });
    if (!project.versions.length) return res.status(409).json({ error: "No saved version is available." });
    project.env = project.versions.pop();
    await project.save();
    res.json({ status: "encrypted_rollback_complete" });
  } catch {
    res.status(503).json({ error: "Unable to restore encrypted version." });
  }
});

module.exports = router;
