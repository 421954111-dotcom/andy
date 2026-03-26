import express from "express";
import crypto from "crypto";
import { commitDB, getDB } from "../storage/db";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

const EventCreateSchema = z.object({
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eventTime: z.string().regex(/^\d{2}:\d{2}$/),
  customer: z.string().min(1).max(120),
  profile: z.string().min(1).max(4000),
  score: z.number().int().min(0).max(10),
  leadId: z.string().min(1).max(128).optional(),
});

router.get("/", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const db = getDB();

  const from = typeof req.query.from === "string" ? req.query.from : "";
  const to = typeof req.query.to === "string" ? req.query.to : "";
  const validFrom = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : null;
  const validTo = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null;

  let list = db.events.filter((e) => e.ownerUserId === authUserId);
  if (validFrom && validTo) {
    list = list.filter((e) => e.eventDate >= validFrom && e.eventDate <= validTo);
  }

  list = list.sort((a, b) => {
    const d = a.eventDate.localeCompare(b.eventDate);
    if (d !== 0) return d;
    return a.eventTime.localeCompare(b.eventTime);
  });

  res.json({ userId: authUserId, events: list });
});

router.post("/", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const parsed = EventCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }

  const { eventDate, eventTime, customer, profile, score, leadId } = parsed.data;

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  commitDB((draft) => {
    draft.events.unshift({
      id,
      ownerUserId: authUserId,
      eventDate,
      eventTime,
      customer,
      profile,
      score,
      leadId: typeof leadId === "string" ? leadId : undefined,
      createdAt,
    });
  });

  const created = getDB().events.find((e) => e.id === id);
  res.json({ event: created });
});

export default router;

