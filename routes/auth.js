const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const router = express.Router();

function tokenFor(user) {
  const secret = process.env.JWT_SECRET || "";
  if (secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
  return jwt.sign({ id: String(user._id), email: user.email }, secret, { expiresIn: "12h" });
}

router.post("/register", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 200) {
    return res.status(400).json({ error: "Enter a valid email and a password of at least 12 characters." });
  }
  try {
    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ email, password: hashed });
    return res.status(201).json({ token: tokenFor(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "An account with that email already exists." });
    return res.status(503).json({ error: "Registration failed. Check database and JWT configuration." });
  }
});

router.post("/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  try {
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    return res.json({ token: tokenFor(user) });
  } catch {
    return res.status(503).json({ error: "Login unavailable. Check database and JWT configuration." });
  }
});

module.exports = router;
