import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type AuthUser = {
  id: string;
  identifier: string;
  displayName?: string;
  role: "SALES" | "ADMIN";
};

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header("Authorization") || "";
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const secret = process.env.JWT_SECRET || "dev_jwt_secret";

  try {
    const payload = jwt.verify(token, secret) as { sub: string };
    if (!payload?.sub) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    (req as any).authUserId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
}

