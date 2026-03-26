import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import path from "path";
import { getDB } from "./storage/db";
import authRouter from "./routes/auth";
import leadsRouter from "./routes/leads";
import eventsRouter from "./routes/events";
import trackingRouter from "./routes/tracking";
import aiRouter from "./routes/ai";
import reportsRouter from "./routes/reports";

dotenv.config();

const app = express();
app.set("trust proxy", true);
app.use(helmet());
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

// Ensure demo persistence is initialized.
getDB();

// Lightweight request logging (helpful for deployments like Render).
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    // eslint-disable-next-line no-console
    console.log(`[req] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/events", eventsRouter);
app.use("/api/tracking", trackingRouter);
app.use("/api/ai", aiRouter);
app.use("/api/reports", reportsRouter);

// Tracking landing page (opened by the "customer" side).
app.get("/t/:token", (req, res) => {
  const token = req.params.token;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Tracking</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; padding: 24px;">
  <h3>正在加载…</h3>
  <p>页面已打开，系统将等待约 10 秒上报强提醒触发。</p>
  <script>
    (function () {
      const token = ${JSON.stringify(token)};
      function post(kind) {
        return fetch('/api/tracking/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, kind })
        }).catch(function () {});
      }

      post('opened').then(function () {
        setTimeout(function () { post('triggered'); }, 10000);
      });
    })();
  </script>
</body>
</html>`);
});

// Serve the existing single-file demo front-end.
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../../index.txt"));
});

// Central error handler (keeps error responses consistent).
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  // eslint-disable-next-line no-console
  console.error("[error]", err);
  res.status(500).json({ error: "Internal Server Error" });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[crm-backend] listening on http://localhost:${port}`);
});

