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
| backend | 3000 | 后端 API 服务 |
| frontend-admin | 8081 | 管理后台 |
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
- **访问地址**: http://localhost:8081
- **手机号**: 13800138000
- **密码**: admin123

### 小程序端
- 小程序端会自动创建用户，无需手动注册

## 题目内容
@您是一个微信小程序开发工程师，请帮我生成一个咖啡品牌小程序，先生成一个首页，包含四个选项卡：首页，点单，订单，我的
### 项目需求
创建一个咖啡品牌微信小程序，包含以下功能：

1. **首页** - 展示轮播图、分类入口、热门推荐、新品上市
2. **点单** - 分类浏览商品、加入购物车、提交订单
3. **订单** - 查看订单列表、订单详情、取餐码
4. **我的** - 用户信息、订单统计、功能菜单

### 技术栈

**后端 (backend)**
- Node.js + Express
- MySQL 数据库
- JWT 身份认证

**管理后台 (frontend-admin)**
- Vue 3 + Vite
- Element Plus UI
- Vue Router

**微信小程序 (frontend-mp)**
- 微信原生开发
- 自定义组件

### 项目结构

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

### 功能特性

1. **用户端功能**
   - 微信一键登录
   - 商品浏览与搜索
   - 购物车管理
   - 在线下单
   - 取餐码查看
   - 订单历史

2. **管理端功能**
   - 管理员登录
   - 仪表盘数据统计
   - 商品管理（增删改查）
   - 分类管理
   - 订单管理与状态更新
   - 用户管理

### Docker 支持

- 所有服务支持 ARM 和 X86 架构
- 使用多阶段构建优化镜像大小
- 包含健康检查机制
- 数据持久化存储
