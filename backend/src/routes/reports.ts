import express from "express";
import { getDB } from "../storage/db";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

function isYMD(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function formatZhDate(dateYMD: string) {
  // Ensure correct parse for YYYY-MM-DD by forcing local midnight.
  const [y, m, d] = dateYMD.split("-").map((x) => Number(x));
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("zh-CN");
}

router.get("/daily", requireAuth, (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const parsed = z.object({ date: z.string().optional() }).safeParse({ date: req.query.date });
  const queryDate = parsed.success && typeof parsed.data.date === "string" ? parsed.data.date : "";
  const date = queryDate && isYMD(queryDate) ? queryDate : "";

  const db = getDB();

  // Default to today if date not provided.
  let effectiveDate = date;
  if (!effectiveDate) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    effectiveDate = `${y}-${m}-${d}`;
  }

  const todaysEvents = db.events.filter(
    (e) => e.ownerUserId === authUserId && e.eventDate === effectiveDate
  );

  const highs = todaysEvents.filter((e) => e.score >= 8);
  const reportStr = `【销售工作日报 - ${formatZhDate(effectiveDate)}】\n\n总计跟进客户：${todaysEvents.length} 家\n高意向推进(≥8分)：${highs.length} 家\n\n重点客户详情：\n${highs
    .map((h) => `- ${h.customer}：${h.profile}`)
    .join("\n")}`;

  res.json({ report: reportStr, date: effectiveDate });
});

export default router;

