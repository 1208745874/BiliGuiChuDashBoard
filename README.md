# B站鬼畜区数据看板

抓取 B 站鬼畜区热门视频，用 DeepSeek 自动分类，并在网页端展示统计图表的练手项目。

链接<http://123.207.11.102/>

## 环境要求

- Node.js 22+（最低 20.19，Vite 8 的要求）
- npm

## 启动

### 1. 后端

```bash
cd backend
npm install
```

手动创建 `backend/.env`（参考 `backend/.env.example`）：

```dotenv
DEEPSEEK_API_KEY=你的 DeepSeek API Key
JWT_SECRET=随便填一串足够长的随机字符串
CORS_ORIGIN=http://localhost:5173
```

```bash
npm run dev
```

后端运行在 http://localhost:3000。

### 2. 前端

```bash
cd frontend
npm install
```

手动创建 `frontend/.env`：

```dotenv
VITE_API_BASE_URL=/api
VITE_PROXY_TARGET=http://localhost:3000
```

```bash
npm run dev
```

打开 http://localhost:5173 。

## 登录账号

演示账号硬编码在后端，前端已预填：

- 用户名：`zsyonghuming`
- 密码：`zspassword`

## 注意

- 首次启动若没有 `backend/db.json`，会自动拉取 B 站数据并调用 DeepSeek 分类。不配置 `DEEPSEEK_API_KEY` 也能启动，但分类会全部变成“其他”。
- 需要能访问 B 站和 DeepSeek 的网络环境。
- 本项目仅供学习。
