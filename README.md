# 咖啡品牌微信小程序

一个完整的咖啡品牌微信小程序全栈项目，包含微信小程序端、管理后台和后端API服务。

## How to Run

### 使用 Docker Compose 运行（推荐）

```bash
# 1. 克隆项目
git clone <repository-url>
cd 1299

# 2. 启动所有服务
docker-compose up --build -d

# 3. 查看服务状态
docker-compose ps

# 4. 查看日志
docker-compose logs -f

# 5. 停止服务
docker-compose down
```

### 本地开发运行

**后端服务：**
```bash
cd backend
npm install
npm run dev
```

**管理后台：**
```bash
cd frontend-admin
npm install
npm run dev
```

**微信小程序：**
1. 使用微信开发者工具打开 `frontend-mp` 目录
2. 在 `app.js` 中修改 `baseUrl` 为后端服务地址

## Services

| 服务 | 端口 | 说明 |
|------|------|------|
| backend | 3001 | 后端 API 服务 |
| frontend-admin | 8083 | 管理后台 |
| mysql | 3306 | MySQL 数据库 |

### API 端点

- 健康检查: `GET /api/health`
- 用户认证: `POST /api/auth/login` (小程序), `POST /api/auth/admin/login` (管理员)
- 商品管理: `/api/products`
- 分类管理: `/api/categories`
- 订单管理: `/api/orders`
- 用户管理: `/api/users`

## 测试账号

### 管理后台
- **访问地址**: http://localhost:8083
- **手机号**: 13800138000
- **密码**: admin123

### 小程序端
- 小程序端会自动创建用户，无需手动注册

## 环境配置

### 小程序配置

| 变量名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `baseUrl` | string | `http://localhost:3001/api` | 后端 API 地址 |

```javascript
// frontend-mp/app.js
globalData: {
  baseUrl: 'http://localhost:3001/api'  // 开发环境
  // baseUrl: 'https://your-api-domain.com/api'  // 生产环境
}
```

### 后端环境变量

在 `docker-compose.yml` 或 `.env` 文件中配置：

| 变量名 | 必填 | 默认值 | 说明 |
|--------|------|--------|------|
| `DB_HOST` | 是 | - | 数据库主机地址 |
| `DB_USER` | 是 | - | 数据库用户名 |
| `DB_PASSWORD` | 是 | - | 数据库密码 |
| `DB_NAME` | 是 | - | 数据库名称 |
| `JWT_SECRET` | 是 | - | JWT 密钥 |
| `MOCK_PAY` | 否 | `true` | 是否使用模拟支付（`true`=模拟，`false`=真实微信支付） |
| `WX_APPID` | 生产必填 | - | 小程序 AppID |
| `WX_SECRET` | 生产必填 | - | 小程序 AppSecret |
| `WX_MCH_ID` | 支付必填 | - | 微信支付商户号 |
| `WX_MCH_KEY` | 支付必填 | - | 微信支付商户密钥 |
| `WX_NOTIFY_URL` | 支付必填 | - | 支付回调通知地址 |

### Mock 模式说明

项目默认运行在 Mock 模式下，无需配置微信相关参数即可完整体验所有功能：

- **登录**：后端未配置 `WX_APPID` / `WX_SECRET` 时，自动使用模拟登录（固定 openid）
- **支付**：`MOCK_PAY=true`（默认）时，支付接口直接将订单标记为已支付，前端会提示"模拟支付成功"

### 生产环境配置

#### 1. 微信登录

1. 登录 [微信公众平台](https://mp.weixin.qq.com)
2. 开发管理 → 开发设置 → 获取 AppID 和 AppSecret
3. 开发管理 → 开发设置 → 配置服务器域名
4. 在 `docker-compose.yml` 中配置：
   ```yaml
   environment:
     WX_APPID: your_appid
     WX_SECRET: your_secret
   ```

#### 2. 微信支付

1. 登录 [微信支付商户平台](https://pay.weixin.qq.com)
2. 获取商户号（mchId）和 API 密钥
3. 关联小程序 AppID
4. 配置支付回调通知地址
5. 在 `docker-compose.yml` 中配置：
   ```yaml
   environment:
     MOCK_PAY: false
     WX_MCH_ID: your_mch_id
     WX_MCH_KEY: your_mch_key
     WX_NOTIFY_URL: https://your-domain.com/api/orders/notify/wechat
   ```

## 项目结构

```
1299/
├── backend/                 # 后端 API 服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── middleware/     # 中间件
│   │   ├── routes/         # 路由
│   │   └── app.js          # 入口文件
│   ├── Dockerfile
│   └── package.json
├── frontend-admin/          # 管理后台
│   ├── src/
│   │   ├── api/            # API 请求
│   │   ├── layout/         # 布局组件
│   │   ├── router/         # 路由配置
│   │   ├── styles/         # 样式文件
│   │   └── views/          # 页面组件
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── frontend-mp/             # 微信小程序
│   ├── pages/              # 页面
│   │   ├── home/           # 首页
│   │   ├── order/          # 点单
│   │   ├── orders/         # 订单列表
│   │   ├── mine/           # 我的
│   │   ├── product/        # 商品详情
│   │   └── order-detail/   # 订单详情
│   ├── images/             # 图片资源
│   ├── app.js              # 小程序入口
│   ├── app.json            # 小程序配置
│   └── project.config.json # 项目配置
├── docker-compose.yml       # Docker Compose 配置
├── .gitignore              # Git 忽略文件
└── README.md               # 项目说明
```

## 功能特性

### 用户端功能
- 微信一键登录
- 商品浏览与搜索
- 购物车管理
- 在线下单
- 微信支付（默认模拟支付，通过 `MOCK_PAY` 环境变量切换真实支付）
- 取餐码查看
- 订单历史

### 管理端功能
- 管理员登录
- 仪表盘数据统计
- 商品管理（增删改查）
- 分类管理
- 订单管理与状态更新
- 用户管理

## Docker 支持

- 所有服务支持 ARM 和 X86 架构
- 使用多阶段构建优化镜像大小
- 包含健康检查机制
- 数据持久化存储
