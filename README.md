# PixelCommerce 电商管理后台

一个功能完善的电商管理后台系统，基于 React + Express 全栈开发，提供商品管理、订单管理、用户管理、社区运营、内容审核、积分体系等一站式后台管理功能。

## 技术栈

### 前端
- **React 19** + **TypeScript** — 核心框架
- **Vite 7** — 构建工具
- **TailwindCSS 4** — 样式方案
- **Radix UI** — 无障碍 UI 组件库
- **ECharts** — 数据可视化图表
- **Zustand** — 状态管理
- **React Router 7** — 路由管理
- **Axios** — HTTP 请求
- **Lucide React** — 图标库

### 后端
- **Express 4** — Web 框架
- **sql.js (SQLite)** — 轻量级数据库
- **JWT** — 身份认证
- **bcryptjs** — 密码加密
- **Multer** — 文件上传

## 功能模块

| 模块 | 说明 |
|------|------|
| 📊 数据仪表盘 | 销售额、订单量、用户数等核心指标可视化 |
| 📦 商品管理 | 商品的增删改查、分类管理 |
| 🛒 订单管理 | 订单列表、状态跟踪、订单详情 |
| 👥 用户管理 | 用户列表、信息管理 |
| 💬 社区管理 | 帖子管理、动态信息流、内容运营 |
| 🔍 内容审核 | 社区内容审核、举报处理 |
| 🎮 积分体系 | 用户积分、等级、徽章、排行榜 |
| 🔔 通知中心 | 系统通知管理与推送 |
| 🛡️ 角色权限 | 角色管理、权限分配 |
| ⚙️ 系统设置 | 系统配置管理 |
| 👤 个人中心 | 个人信息、密码修改 |

## 项目结构

```
dianshang_system/
├── backend/                  # 后端服务
│   └── src/
│       ├── index.js          # 入口文件
│       ├── db.js             # 数据库初始化
│       ├── config.js         # 配置文件
│       ├── lib/              # 工具库（缓存、通知等）
│       ├── middleware/        # 中间件（认证等）
│       └── routes/           # API 路由
│           ├── auth.js       # 认证
│           ├── products.js   # 商品
│           ├── orders.js     # 订单
│           ├── users.js      # 用户
│           ├── dashboard.js  # 仪表盘
│           ├── community.js  # 社区
│           ├── posts.js      # 帖子
│           ├── audit.js      # 内容审核
│           ├── gamification.js # 积分体系
│           ├── notifications.js # 通知
│           ├── roles.js      # 角色权限
│           ├── settings.js   # 系统设置
│           └── upload.js     # 文件上传
├── frontend/                 # 前端应用
│   └── src/
│       ├── App.tsx           # 根组件与路由配置
│       ├── main.tsx          # 入口文件
│       ├── components/       # 公共组件
│       ├── pages/            # 页面组件
│       ├── store/            # Zustand 状态管理
│       ├── hooks/            # 自定义 Hooks
│       ├── lib/              # 工具函数与 API 封装
│       └── types/            # TypeScript 类型定义
├── render.yaml               # Render 部署配置
└── .gitignore
```

## 快速开始

### 环境要求

- **Node.js** >= 18
- **npm** >= 9

### 安装与运行

**1. 克隆项目**

```bash
git clone https://github.com/xiao-emperor/dianshang_system.git
cd dianshang_system
```

**2. 启动后端**

```bash
cd backend
npm install
npm run dev
```

后端默认运行在 `http://localhost:3001`

**3. 启动前端**

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 `http://localhost:5173`

### 环境变量

在 `backend/` 目录下创建 `.env` 文件（可选）：

```env
PORT=3001
JWT_SECRET=your_jwt_secret
FRONTEND_URL=http://localhost:5173
```

## 部署

- **后端**：已配置 `render.yaml`，支持一键部署到 [Render](https://render.com)
- **前端**：已配置 `netlify.toml`，支持一键部署到 [Netlify](https://netlify.com)

## 许可证

MIT
