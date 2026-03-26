import express from "express";
import crypto from "crypto";
import { commitDB, getDB } from "../storage/db";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

function randomToken() {
  // URL-safe token.
  return crypto.randomBytes(16).toString("hex");
}

const TrackingLinkCreateSchema = z.object({
  documentName: z.string().min(1).max(200),
  leadId: z.string().min(1).max(128).optional(),
});

const HeartbeatSchema = z.object({
  token: z.string().min(1).max(200),
  kind: z.enum(["opened", "triggered"]),
});

router.post("/links", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const parsed = TrackingLinkCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const { documentName, leadId } = parsed.data;

  const proto =
    (req.headers["x-forwarded-proto"] as string | undefined) ||
    req.protocol ||
    "http";
  const base = `${proto}://${req.get("host")}`;

  const trackingToken = randomToken();
  const trackingLinkId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  commitDB((draft) => {
      draft.trackingLinks.push({
        id: trackingLinkId,
        token: trackingToken,
        createdByUserId: authUserId,
        documentName: documentName.trim(),
        leadId,
        createdAt,
      });
  });

  res.json({
    trackingLinkId,
    trackingToken,
    trackingUrl: `${base}/t/${trackingToken}`,
    documentName: documentName.trim(),
  });
});

router.post("/heartbeat", (req, res) => {
  const parsed = HeartbeatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const { token, kind } = parsed.data;

  const db = getDB();
  const link = db.trackingLinks.find((l) => l.token === token);
  if (!link) {
    res.status(404).json({ error: "Tracking link not found" });
    return;
  }

  commitDB((draft) => {
    const now = new Date().toISOString();
    if (kind === "opened") {
      const existing = draft.trackingOpens.find((o) => o.trackingLinkId === link.id);
      if (!existing) {
        draft.trackingOpens.push({
          id: crypto.randomUUID(),
          trackingLinkId: link.id,
          openedAt: now,
        });
      }
      return;
    }

    // triggered
    const existing = draft.trackingOpens.find((o) => o.trackingLinkId === link.id) || null;
    if (!existing) {
      const created = {
        id: crypto.randomUUID(),
        trackingLinkId: link.id,
        openedAt: now,
        triggeredAt: now,
      };
      draft.trackingOpens.push(created);
      return;
    }
    existing.triggeredAt = now;
  });

  res.json({ ok: true });
});

router.get("/status", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const parsed = z.object({ trackingLinkId: z.string().min(1).max(128) }).safeParse({
    trackingLinkId: req.query.trackingLinkId,
  });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const trackingLinkId = parsed.data.trackingLinkId;

  const db = getDB();
  const link = db.trackingLinks.find((l) => l.id === trackingLinkId);
  if (!link) {
    res.status(404).json({ error: "Tracking link not found" });
    return;
  }
  if (link.createdByUserId !== authUserId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const opens = db.trackingOpens.filter((o) => o.trackingLinkId === trackingLinkId);
  const opened = opens.some((o) => !!o.openedAt);
  const triggered = opens.some((o) => !!o.triggeredAt);
  const triggeredAt = opens
    .map((o) => o.triggeredAt)
    .filter(Boolean)
    .sort()
    .slice(-1)[0] || null;

  res.json({ opened, triggered, triggeredAt });
});

export default router;

