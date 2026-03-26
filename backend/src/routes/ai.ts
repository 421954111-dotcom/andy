import express from "express";
import crypto from "crypto";
import OpenAI from "openai";
import { commitDB, getDB } from "../storage/db";
import { requireAuth } from "../middleware/auth";
import { z } from "zod";

const router = express.Router();

function getLocalYMD(dateObj: Date) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function safeExtractJson(text: string) {
  // Try to find the first JSON object in the response.
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (e) {
    return null;
  }
}

const ExtractSchema = z.object({
  text: z.string().min(1).max(20000),
});

router.post("/extract", requireAuth, async (req, res) => {
  const authUserId = (req as any).authUserId as string;
  const parsed = ExtractSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload" });
    return;
  }
  const { text } = parsed.data;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    // Demo fallback: keep the same response shape but use deterministic mock extraction.
    const customer = text.includes("王总") ? "王总 (AI提取)" : "客户 (AI提取)";
    let budget = "约 80,000 元";
    let painPoints = "担心学习成本高";
    let nextStep = "下周三上午当面面谈签合同";
    if (text.includes("10万")) {
      budget = "100,000 元 (测试预算)";
      painPoints = "每次开会整理纪要太痛苦，效率低";
      nextStep = "下周一发送正式系统部署方案";
    }

    const eventDateOffsetDays = 3;
    const eventTime = "10:00";
    const eventDate = getLocalYMD(new Date(Date.now() + eventDateOffsetDays * 86400000));

    const eventId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const profile = `预算${budget}，痛点：${painPoints}`;

    commitDB((draft) => {
      draft.events.unshift({
        id: eventId,
        ownerUserId: authUserId,
        eventDate,
        eventTime,
        customer,
        profile,
        score: 8,
        createdAt,
      });
    });

    const createdEvent = getDB().events.find((e) => e.id === eventId) || null;
    res.json({
      extraction: { customer, budget, painPoints, nextStep, eventDate, eventTime, eventDateOffsetDays },
      createdEvent,
      mock: true,
    });
    return;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const openai = new OpenAI({ apiKey });

  const system = [
    "你是一个销售助手。",
    "从用户提供的会议/聊天记录中提取结构化关键信息。",
    "只输出严格的 JSON，不要输出任何多余文字。",
    "JSON 字段要求：",
    "- customer: 客户称呼（如 王总/李总），若无法识别则返回 '客户 (AI提取)'。",
    "- budget: 预算金额与单位描述（例如 '约 80,000 元'）。若无法识别返回 '未明确预算'。",
    "- painPoints: 客户的核心痛点（1-3 条简短短语，尽量用中文）。",
    "- nextStep: 下一步行动（用一句话，尽量包含时间/方式）。",
    "- eventDateOffsetDays: 下一次跟进安排相对今天的天数（整数，默认 3）。",
    "- eventTime: 下一次跟进的时间（格式 HH:mm，默认 10:00）。",
  ].join("\n");

  const userPrompt = `请提取信息并按要求返回 JSON。\n\n记录内容如下：\n${text}`;

  try {
    const completion = await openai.chat.completions.create({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices?.[0]?.message?.content || "";
    const parsed = safeExtractJson(content);
    if (!parsed) throw new Error("AI 返回无法解析的结构化结果");

    const customer = typeof parsed.customer === "string" ? parsed.customer : "客户 (AI提取)";
    const budget = typeof parsed.budget === "string" ? parsed.budget : "未明确预算";
    const painPoints = typeof parsed.painPoints === "string" ? parsed.painPoints : "";
    const nextStep = typeof parsed.nextStep === "string" ? parsed.nextStep : "";

    const offsetDays = Number.isFinite(Number(parsed.eventDateOffsetDays)) ? Math.max(0, Number(parsed.eventDateOffsetDays)) : 3;
    let eventTime = typeof parsed.eventTime === "string" ? parsed.eventTime : "10:00";
    if (!/^\d{2}:\d{2}$/.test(eventTime)) eventTime = "10:00";

    const eventDate = getLocalYMD(new Date(Date.now() + offsetDays * 86400000));

    const eventId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const profile = `预算${budget}，痛点：${painPoints}`;

    commitDB((draft) => {
      draft.events.unshift({
        id: eventId,
        ownerUserId: authUserId,
        eventDate,
        eventTime,
        customer,
        profile,
        score: 8,
        createdAt,
      });
    });

    const createdEvent = getDB().events.find((e) => e.id === eventId) || null;
    res.json({
      extraction: { customer, budget, painPoints, nextStep, eventDate, eventTime, eventDateOffsetDays: offsetDays },
      createdEvent,
    });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || "AI 提取失败" });
  }
});

export default router;

