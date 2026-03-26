import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { getDB } from "../storage/db";
import type { User } from "../storage/types";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

function publicUser(u: User) {
  return { id: u.id, identifier: u.identifier, displayName: u.displayName, role: u.role };
}

const LoginSchema = z.object({
  identifier: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

router.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const { identifier, password } = parsed.data;

  const db = getDB();
  const user = db.users.find((u) => u.identifier === identifier);
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const secret = process.env.JWT_SECRET || "dev_jwt_secret";
  const token = jwt.sign({ sub: user.id }, secret, { expiresIn: "7d" });

  res.json({ token, user: publicUser(user) });
});

router.get("/me", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string | undefined;
  const db = getDB();
  const user = db.users.find((u) => u.id === authUserId);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ user: publicUser(user) });
});

export default router;

