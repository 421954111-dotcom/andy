# 创爽AI 极简销售外挂（CRM Demo）

这是一个单文件前端 Demo（`index.txt`），通过后端 API 实现登录、线索/日程管理、追踪雷达与 AI 提取（可配置 OpenAI）。

后端使用 `backend/data/db.json` 做演示级持久化（便于直接跑通全链路）。

## 启动方式

1. 启动后端（并自动服务前端 `index.txt`）
   - 在 `backend/` 目录执行：`npm run dev`
   - 启动后访问：`http://localhost:3001/`

2. 环境变量（见 `backend/.env.example`）
   - 默认 JWT：`dev_jwt_secret`
   - 默认演示账号：`sales_001 / 123456`（另一个：`sales_002 / 123456`）
   - 如需真实 OpenAI 提取：设置 `OPENAI_API_KEY`（没有则走 mock 但仍会落库日程）

## 快速验证清单

1. 登录
   - 打开页面，点右上角设置进入登录
   - 使用 `sales_001 / 123456` 登录成功

2. 线索列表与抢单
   - 切到「建档」Tab
   - 搜索任意公司名（例如包含“腾讯”）
   - 打开未锁定的线索并点「确认建档」
   - 该线索应显示为“已有跟进”（后续刷新列表可见）

3. 日历日程新增
   - 切到「日历」Tab
   - 点「新建日程」，填写客户/画像/分数，保存
   - 返回日程列表应看到新增条目（且分数条形正常）

4. 雷达追踪（10 秒强提醒）
   - 切到「雷达」Tab
   - 点击「生成专属追踪链接」
   - 点击「模拟客户点击」
   - 打开追踪页后约 10 秒，CRM 侧应弹出强提醒 toast

5. AI 写跟进/提取并写入日历
   - 切到「AI跟进」Tab
   - 粘贴/填入一段聊天文本，然后点「AI 提取并保存」
   - 返回「已同步至日历」的结果卡片，并且日历中应出现由接口返回创建的事件

## 关键 API

- `POST /api/auth/login`：登录（返回 JWT）
- `GET /api/auth/me`：获取当前用户
- `GET /api/leads?search=`：线索列表
- `POST /api/leads/:id/claim`：认领线索（若已锁定返回 409）
- `GET /api/events?from=&to=`：日程列表（当前用户）
- `POST /api/events`：新增日程（当前用户）
- `POST /api/tracking/links`：生成追踪链接（JWT 鉴权）
- `GET /t/:token`：追踪落地页（会上报 opened + 10 秒后的 triggered）
- `POST /api/tracking/heartbeat`：心跳上报（不依赖 JWT，只依赖 token）
- `GET /api/tracking/status?trackingLinkId=`：状态轮询（JWT 鉴权）
- `POST /api/ai/extract`：AI 提取并创建日程（JWT 鉴权）
- `GET /api/reports/daily?date=`：日报生成（当前用户）

## Render 部署（部署 API + Demo 页面）

1. 创建 Render Web Service
   - 选择 Node 运行环境
   - 将仓库指向包含根目录 `index.txt` 的项目（不要只部署 `backend/` 文件夹）

2. 环境变量（Environment）
   - `JWT_SECRET`：默认 `dev_jwt_secret`（建议你改）
   - `OPENAI_API_KEY`：可选；没有则使用 mock 提取并仍写入日程
   - `OPENAI_MODEL`：默认 `gpt-4o-mini`
   - `PORT`：Render 会自动注入（代码会读取 `process.env.PORT`）

3. 构建与启动命令（Commands）
   - Build Command：`cd backend && npm install && npm run build`
   - Start Command：`cd backend && npm run start`

4. 重要说明（数据持久化）
   - 当前实现使用 `backend/data/db.json` 做演示级持久化。
   - Render 部署在没有持久化磁盘时，重启/扩容可能会丢失数据；如需稳定数据请后续改成外部数据库。

