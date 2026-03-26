import express from "express";
import { commitDB, getDB } from "../storage/db";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

function toLeadResponse(db: ReturnType<typeof getDB>, lead: any) {
  const assigned = lead.assignedToUserId
    ? db.users.find((u) => u.id === lead.assignedToUserId)
    : null;
  return {
    id: lead.id,
    name: lead.name,
    legalRep: lead.legalRep,
    code: lead.code,
    region: lead.region,
    shareholders: lead.shareholders,
    score: lead.score,
    followedBy: assigned?.displayName ?? null,
  };
}

router.get("/", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const db = getDB();

  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const list = db.leads
    .filter((l) => (search ? l.name.toLowerCase().includes(search.toLowerCase()) : true))
    .sort((a, b) => {
      // Put unassigned first, then by score desc.
      const aa = a.assignedToUserId ? 1 : 0;
      const bb = b.assignedToUserId ? 1 : 0;
      if (aa !== bb) return aa - bb;
      return b.score - a.score;
    });

  res.json({
    userId: authUserId,
    leads: list.map((lead) => toLeadResponse(db, lead)),
  });
});

router.post("/:id/claim", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const leadIdParsed = z.object({ id: z.string().min(1).max(128) }).safeParse({ id: req.params.id });
  if (!leadIdParsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const leadId = leadIdParsed.data.id;

  const db = getDB();
  const lead = db.leads.find((l) => l.id === leadId);
  if (!lead) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  if (lead.assignedToUserId) {
    const assigned = db.users.find((u) => u.id === lead.assignedToUserId);
    res.status(409).json({
      error: "Lead already claimed",
      followedBy: assigned?.displayName ?? null,
    });
    return;
  }

  commitDB((draft) => {
    const l = draft.leads.find((x) => x.id === leadId);
    if (!l) return;
    l.assignedToUserId = authUserId;
    l.assignedAt = new Date().toISOString();
  });

  const updated = getDB().leads.find((l) => l.id === leadId);
  res.json({
    lead: updated ? toLeadResponse(getDB(), updated) : null,
  });
});

export default router;

