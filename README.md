# B站鬼畜区数据看板（BiliGuichuDshbd）

一个抓取 B 站鬼畜区热门视频、用大模型自动分类、并在网页端做统计可视化的全栈练手项目。

- **后端**：定时拉取 B 站排行榜数据 → 补全视频详情 → 调用 DeepSeek 分类 → 写入本地 JSON 并缓存在内存
- **前端**：登录后查看统计卡片、分类占比饼图、播放量 TOP 10 柱状图、播放量衰减折线图、视频列表与播放弹窗，支持导出 CSV
- **扩展**：提供多 Agent 分析接口（采集员 / 分析师 / 报告员）

## 功能一览

- 登录 / JWT 鉴权（token 有效期 2 小时，自动携带、401 自动回登录）
- 首页看板：视频总数、总播放量、分类数量三个统计卡片
- 图表：分类占比饼图、播放量 TOP 10 柱状图、播放量衰减折线图（ECharts）
- 视频列表：按分类筛选、每页 10 条分页、播放量以“万”为单位格式化
- 视频详情弹窗：封面、B 站内嵌播放器、UP 主、简介、标签、点赞 / 投币 / 评论数、跳转 B 站
- 导出当前列表为 CSV（带 BOM，Excel 打开不乱码）
- 多 Agent 分析接口：基于本地视频缓存和热梗百科生成 Markdown 分析报告（目前只有后端接口，没有前端入口）

## 技术栈

| 部分 | 技术 |
| --- | --- |
| 前端 | Vue 3（`<script setup>`）、TypeScript、Vite、Vue Router、Axios、ECharts |
| 后端 | Node.js、Express 5、TypeScript（用 tsx 直接运行）、node-cron、jsonwebtoken、axios、OpenAI SDK（兼容 DeepSeek） |
| 存储 | 本地 `backend/db.json`（运行时数据，已在 `.gitignore` 中） |
| AI | DeepSeek Chat：视频分类、多 Agent 分析 |

## 项目结构

```
BiliGuichuDshbd/
├─ backend/
│  ├─ src/
│  │  ├─ index.ts        # 入口：路由、鉴权、限流、定时任务、数据更新
│  │  ├─ bilibili.ts     # 拉取 B 站排行榜与视频详情
│  │  ├─ classifier.ts   # 调用 DeepSeek 给视频分类（批量 + 重试）
│  │  ├─ categories.ts   # 允许的分类白名单
│  │  ├─ storage.ts      # db.json 读写
│  │  ├─ auth.ts         # JWT 鉴权中间件
│  │  ├─ agent.ts        # 多 Agent 协同分析
│  │  ├─ agentTools.ts   # Agent 工具：搜索本地视频 / 查询热梗百科
│  │  ├─ memeWiki.json   # 本地热梗百科数据
│  │  ├─ types.ts        # Video、APIResponse 等类型定义
│  │  └─ test-ranking.ts # 临时测试脚本
│  └─ package.json
├─ frontend/
│  ├─ src/
│  │  ├─ views/Dashboard.vue   # 首页看板
│  │  ├─ views/About.vue       # 关于页
│  │  ├─ components/ChartBox.vue # ECharts 通用容器
│  │  ├─ api/request.ts        # axios 封装（自动带 token、统一解包）
│  │  ├─ router/index.ts       # 路由
│  │  ├─ categories.ts         # 分类按钮排序（需与后端白名单一致）
│  │  ├─ types.ts              # 前端类型
│  │  ├─ App.vue / main.ts
│  │  └─ style.css
│  └─ package.json
├─ .gitignore
└─ README.md
```

## 快速开始

### 环境要求

- Node.js 20+（建议 22），npm

### 1. 配置并启动后端

```bash
cd backend
npm install
```

在 `backend/.env` 中配置（`.env` 已被 gitignore，需要自己创建）：

```dotenv
DEEPSEEK_API_KEY=你的 DeepSeek API Key
JWT_SECRET=一串足够长的随机字符串
CORS_ORIGIN=http://localhost:5173
```

启动：

```bash
npm run dev
# 后端运行在 http://localhost:3000
```

首次启动若没有 `backend/db.json`，会立即拉取一次数据；之后由定时任务更新。

> 后端目前只有 `dev` 脚本（`tsx watch src/index.ts`），没有生产构建脚本；部署时可使用 `npx tsx src/index.ts` 或自行编译。

### 2. 配置并启动前端

```bash
cd frontend
npm install
```

在 `frontend/.env`（或 `.env.development`）中配置：

```dotenv
VITE_API_BASE_URL=/api
VITE_PROXY_TARGET=http://localhost:3000
```

> 开发模式必须同时提供这两个变量，否则 `vite.config.ts` 会直接报错退出；
> 打包（production）只需要 `VITE_API_BASE_URL`。
> `VITE_PROXY_TARGET` 只在开发服务器里把 `/api` 代理到后端。

启动：

```bash
npm run dev
```

打开终端提示的地址（默认 http://localhost:5173）。

生产构建：

```bash
npm run build
```

> 前端与后端均以 `/api` 作为接口前缀，生产环境建议用 Nginx 等把前端静态资源和后端放在同一域名下，并反向代理 `/api`。

### 3. 登录

演示账号密码硬编码在后端代码里，前端登录框已预填：

- 用户名：`zsyonghuming`
- 密码：`zspassword`

> 仅用于学习演示，上线前请替换成真正的用户体系。

## 数据更新机制

1. 启动时 `initData()` 读取 `backend/db.json`；如果文件不存在，则立即调用 `updateData()` 拉取一次。
2. `updateData()` 的流程：
   - 请求 B 站排行榜接口（分区 `rid=1007`，即鬼畜区，`type=all`）
   - 每 4 个视频为一批并发请求详情，批与批之间暂停 1 秒控制频率
   - `classifyVideos()` 每 10 个标题调用一次 DeepSeek，单批最多重试 3 次，仍失败则归为“其他”
   - 更新内存缓存 `cachedVideos`，并写入 `db.json`
3. `cron.schedule('30 15 * * *')`：每天 15:30（**服务器本地时区**）自动更新一次。

### 分类白名单

`backend/src/categories.ts` 与 `frontend/src/categories.ts` 各有一份，修改时需要同步：

`哲学`、`念诗`、`RAP`、`鬼畜调音`、`音MAD`、`鬼畜剧场`、`全明星`、`其他`

## API 概览

统一响应格式：

```json
{ "code": 0, "message": "success", "data": null }
```

`code` 为 0 表示成功，非 0 表示失败。除健康检查和登录外，其余接口都需要请求头 `Authorization: Bearer <token>`。`/api` 下的接口限流：15 分钟内最多 300 次请求。

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 否 | 登录，请求体 `{ username, password }`，返回 JWT（2 小时有效） |
| GET | `/api/health` | 否 | 健康检查 |
| GET | `/api/videos` | 是 | 当前缓存的全部视频 |
| GET | `/api/video/:id` | 是 | 单个视频详情（BV 号），不存在返回 404 |
| GET | `/api/categories` | 是 | 各分类的视频数量统计 |
| GET | `/api/status` | 是 | 上次更新时间（ISO 字符串） |
| POST | `/api/agent/multi-analyze` | 是 | 请求体 `{ question }`，返回多 Agent 分析报告（Markdown） |
| GET | `/api/error-test` | 否 | 触发一次 500，用于测试全局错误处理 |

## 多 Agent 分析

`runMultiAgent()` 依次启动三个角色：

1. **采集员**：只持有 `search_bilibili` 工具，从内存缓存的视频标题中按关键词搜索（最多返回 3 条），罗列原始数据。
2. **分析师**：只持有 `search_meme_wiki` 工具，读取 `backend/src/memeWiki.json` 了解梗的背景，分析视频为什么火、属于什么流派。
3. **报告员**：没有工具，把分析结论整理成结构化的 Markdown 报告。

每个 Agent 最多进行 8 轮工具调用循环，超过则返回“执行超时”。

## 已知问题与待改进

- **更新时间不刷新**：`updateData()` 只更新了内存中的 `cachedVideos` 和磁盘上的 `db.json`，没有同步内存变量 `lastUpdateTime`，因此 `/api/status` 会一直返回启动时加载的旧时间，直到服务重启。修复方向：让 `saveToDB()` 返回本次写入的时间戳并赋值给 `lastUpdateTime`。
- **定时任务时区**：`cron.schedule('30 15 * * *')` 使用服务器本地时区，部署到 UTC 服务器时实际对应北京时间 23:30，可用 `timezone` 选项指定 `Asia/Shanghai`。
- **数据不持久**：`db.json` 写在本地磁盘，若部署平台的文件系统不持久化，重启后缓存数据和时间都会重置。
- **前端时间刷新**：`/status` 只在页面 `onMounted` 时请求一次，页面长开不会自动刷新；且显示的是原始 UTC 字符串，未转成本地时间。
- **鉴权较简单**：账号密码硬编码、JWT 密钥从环境变量读取，仅适合学习演示。
- **分类降级**：AI 分类依赖模型输出稳定性，失败或漏返回的视频会降级为“其他”。
- **`backend/src/test-ranking.ts`** 为临时测试脚本，可以删除。

## 说明

本项目仅用于学习练手，B 站接口与数据版权归 B 站及原作者所有，请勿用于商业用途。
