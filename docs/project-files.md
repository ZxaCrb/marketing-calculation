# 项目文件说明

本文档说明当前项目的目录、文件职责、文件之间的调用关系，以及当前阶段已经实现和暂未实现的边界。

## 一、项目定位

当前项目不是单纯的聊天工具，而是一个“AI 引导式业务表单系统”原型。

当前阶段目标：

1. 用户选择登录身份。
2. 系统读取用户权限。
3. 用户选择系统功能。
4. 用户输入自然语言。
5. AI 只负责引导用户补全当前功能所需表格。
6. 后端合并表格数据并校验缺失项。
7. 前端展示聊天、表格状态、缺失字段和确认按钮。

当前阶段暂不做：

1. 产品正式匹配。
2. 产品价格查询。
3. 测算公式。
4. 测算结果导出。
5. 正式密码登录。
6. Session 持久化到 MySQL。

## 二、根目录

```text
marketing-calculation
├─ package.json
├─ package-lock.json
├─ README.md
├─ .gitignore
├─ backend/
├─ frontend/
├─ data/
├─ docs/
└─ node_modules/
```

### `package.json`

项目根配置，使用 npm workspaces 管理前端和后端。

主要脚本：

```text
npm run dev
```

同时启动：

1. `backend`
2. `frontend`

其他脚本：

```text
npm run dev:backend
npm run dev:frontend
npm run build
npm run start
```

### `package-lock.json`

依赖锁定文件。用于保证不同机器安装的 npm 包版本一致。

### `.gitignore`

忽略：

```text
node_modules/
dist/
.env
日志文件
```

其中 `.env` 被忽略是因为它包含 API Key 和数据库密码。

### `README.md`

项目入口说明文档，描述项目目标、启动方式和基础目录。

## 三、后端目录

```text
backend
├─ package.json
├─ .env
├─ .env.example
├─ src/
└─ scripts/
```

### `backend/package.json`

后端依赖和脚本。

主要依赖：

```text
express     Web 服务
cors        跨域处理
dotenv      读取 .env
mysql2      连接 MySQL
nanoid      生成 session_id
```

主要脚本：

```text
npm run dev --workspace backend
npm run start --workspace backend
npm run init:core-tables --workspace backend
npm run seed:mysql --workspace backend
```

### `backend/.env`

本地真实配置文件，不提交 Git。

当前包含：

```text
PORT
AI_BASE_URL
AI_API_KEY
AI_CHAT_ID
FORM_AGENT_BASE_URL
FORM_AGENT_API_KEY
FORM_AGENT_CHAT_ID
MYSQL_HOST
MYSQL_PORT
MYSQL_USER
MYSQL_PASSWORD
MYSQL_DATABASE
```

说明：

1. `AI_*` 是通用 AI 配置。
2. `FORM_AGENT_*` 是表格填充 Agent 配置。
3. 如果没有单独配置 `FORM_AGENT_*`，代码会默认复用 `AI_*`。
4. `MYSQL_*` 用于读取用户权限和后续产品数据。

### `backend/.env.example`

环境变量模板，不放真实密钥和密码。

## 四、后端 `src`

```text
backend/src
├─ server.js
├─ config.js
├─ fastgptClient.js
├─ prompts.js
├─ agents/
├─ db/
├─ forms/
├─ functions/
├─ prompts/
└─ sessions/
```

### `backend/src/server.js`

后端主入口。

职责：

1. 创建 Express 应用。
2. 开启 CORS。
3. 解析 JSON 请求。
4. 暴露 API。
5. 统一处理错误。
6. 监听端口。

当前 API：

```text
GET  /api/health
GET  /api/users
GET  /api/users/:username/permissions
GET  /api/functions
GET  /api/sessions/:sessionId
POST /api/sessions/:sessionId/confirm
POST /api/chat
```

核心接口是：

```text
POST /api/chat
```

它已经不再只是“AI 代理接口”，而是“会话推进接口”。

请求包含：

```text
session_id
username
active_permission
function_code
message
```

返回包含：

```text
session_id
assistant_reply
status
active_function
active_permission
form_data
missing_fields
uncertain_fields
```

### `backend/src/config.js`

统一读取环境变量。

其他文件不直接读取 `.env`，而是从这里拿配置。

主要配置：

```text
端口
通用 AI 地址和 Key
表格 Agent 地址和 Key
MySQL 连接信息
```

### `backend/src/fastgptClient.js`

旧版 FastGPT 调用封装。

当前主流程已经改用：

```text
agents/agentClient.js
```

该文件暂时保留，后续确认不需要后可以删除。

### `backend/src/prompts.js`

旧版普通聊天提示词。

当前表格填充流程主要使用：

```text
prompts/formFillerPrompt.js
```

该文件暂时保留。

## 五、后端 Agent 模块

```text
backend/src/agents
├─ agentClient.js
├─ agentRegistry.js
└─ formFillerAgent.js
```

### `agentRegistry.js`

Agent 注册表。

当前有：

```text
formFiller  表格填充 Agent
general     通用 Agent
```

作用：

1. 集中管理不同 Agent 的 baseUrl、apiKey、chatId。
2. 后续增加多个 Agent 时，不需要改主业务逻辑。

### `agentClient.js`

统一 Agent 调用客户端。

职责：

1. 按 Agent 名称读取配置。
2. 调用兼容 OpenAI/FastGPT 的 `/v1/chat/completions`。
3. 处理网络错误。
4. 解析返回内容。

后续如果你更换 API：

1. 如果新 API 仍兼容 `/v1/chat/completions`，通常只改 `.env`。
2. 如果新 API 不兼容，只需要改这个文件，不影响业务流程。

### `formFillerAgent.js`

表格填充 Agent 业务封装。

职责：

1. 构造表格填充消息。
2. 调用 `agentClient.js`。
3. 尝试解析 AI 返回的 JSON。
4. 如果 AI 没有返回合法 JSON，则降级为普通回复，不破坏表格数据。

## 六、后端 Prompt 模块

```text
backend/src/prompts
└─ formFillerPrompt.js
```

### `formFillerPrompt.js`

表格填充 Agent 的系统提示词。

它明确约束 AI：

1. 只负责引导用户补全表格。
2. 不查产品价格。
3. 不执行计算。
4. 不编造数据库参数。
5. 不越过用户确认。
6. 必须返回 JSON。

## 七、后端 Session 模块

```text
backend/src/sessions
└─ sessionStore.js
```

### `sessionStore.js`

内存 Session 存储。

每个 session 包含：

```text
id
username
activePermission
activeFunction
formData
formStatus
messages
createdAt
updatedAt
```

当前使用内存 Map，所以：

1. 项目重启后 session 会丢失。
2. 这是当前原型阶段的设计。
3. 后续可以迁移到 MySQL。

## 八、后端 Function 模块

```text
backend/src/functions
├─ functionTemplates.js
└─ functionRouter.js
```

### `functionTemplates.js`

系统功能模板。

当前支持：

```text
marketing_calculation  营销测算
product_query          产品查询
```

每个功能定义：

```text
function_code
function_name
description
form_shape
required_rules
```

这个文件是后续扩展新功能的关键入口。

### `functionRouter.js`

简单功能识别模块。

当前只做规则判断：

```text
包含“查、查询、价格、开票价、成本” → product_query
包含“测算、搭赠、固投、销量、件、箱、瓶” → marketing_calculation
```

目前前端已经提供手动功能选择，所以该模块主要作为兜底。

## 九、后端 Forms 模块

```text
backend/src/forms
├─ formMerger.js
└─ formValidator.js
```

### `formMerger.js`

合并表格数据。

AI 每轮只返回 `form_patch`，后端把它合并进当前 `formData`。

### `formValidator.js`

表格完整性校验。

这一步由程序做，不交给 AI。

当前校验：

营销测算：

```text
每个产品行必须有 product_name_raw
每个产品行必须有 quantity
每个产品行必须有 unit
每个产品行必须有 behavior_code
如果有固定投入，必须有 amount
```

产品查询：

```text
必须有 product_name_raw
```

校验结果决定：

```text
clarifying  继续追问
confirming  可以让用户确认
```

## 十、后端 DB 模块

```text
backend/src/db
├─ mysql.js
└─ permissionsRepository.js
```

### `mysql.js`

创建 MySQL 连接。

统一设置：

```text
utf8mb4
```

避免中文乱码。

### `permissionsRepository.js`

读取用户和权限。

当前使用表：

```text
user_permissions
```

对外提供：

```text
listUsers()
getUserPermissions(username)
```

## 十一、后端 scripts

```text
backend/scripts
├─ init-core-tables.js
└─ seed-mysql.js
```

### `init-core-tables.js`

创建当前核心表：

```text
user_permissions
product_data
```

并写入测试数据。

当前主流程只使用：

```text
user_permissions
```

### `seed-mysql.js`

早期测试数据脚本。

创建：

```text
departments
users
products
product_aliases
department_products
```

它是更细分的结构化产品模型，目前暂时不接入主流程。

## 十二、前端目录

```text
frontend
├─ package.json
├─ index.html
├─ vite.config.js
├─ src/
└─ dist/
```

### `frontend/package.json`

前端依赖和脚本。

主要依赖：

```text
react
react-dom
vite
lucide-react
```

### `frontend/index.html`

前端 HTML 入口。

React 挂载到：

```html
<div id="root"></div>
```

### `frontend/vite.config.js`

Vite 配置。

关键配置：

```text
/api → http://localhost:8787
```

因此前端请求：

```text
/api/chat
```

会代理到：

```text
http://localhost:8787/api/chat
```

### `frontend/src/main.jsx`

前端主逻辑。

职责：

1. 加载用户列表。
2. 加载用户权限。
3. 加载功能列表。
4. 管理当前会话。
5. 发送用户消息。
6. 接收后端返回的表格状态。
7. 展示聊天内容。
8. 展示当前表格。
9. 展示缺失字段和不确定字段。
10. 调用确认接口。

当前页面结构：

```text
左侧：用户、权限、功能、历史对话
中间：聊天区
右侧：当前表格状态
```

### `frontend/src/styles.css`

前端样式。

控制：

1. 三栏布局。
2. 聊天消息样式。
3. 表格状态面板。
4. 输入框。
5. 移动端适配。

### `frontend/dist`

构建产物。

由以下命令生成：

```text
npm run build
```

不要手动修改。

## 十三、数据和文档目录

```text
data
└─ sample-input.csv

docs
├─ calculation-model.md
└─ project-files.md
```

### `data/sample-input.csv`

早期示例输入数据。

当前主流程未读取该文件。

### `docs/calculation-model.md`

测算模型说明。

当前计算逻辑暂时跳过，所以该文档只作为后续参考。

### `docs/project-files.md`

当前文档。

用于说明项目文件职责和调用关系。

## 十四、当前主流程

```text
前端启动
  ↓
GET /api/users
  ↓
GET /api/users/:username/permissions
  ↓
GET /api/functions
  ↓
用户选择用户、权限、功能
  ↓
用户输入自然语言
  ↓
POST /api/chat
  ↓
server.js 获取或创建 session
  ↓
加载 functionTemplates.js 中的功能模板
  ↓
formFillerAgent.js 调用 AI
  ↓
AI 返回 form_patch
  ↓
formMerger.js 合并表格
  ↓
formValidator.js 校验缺失字段
  ↓
server.js 返回 assistant_reply 和 form_data
  ↓
前端展示聊天和表格状态
  ↓
表格完整后用户点击确认
  ↓
POST /api/sessions/:sessionId/confirm
```

## 十五、后续扩展入口

### 新增一个系统功能

主要改：

```text
backend/src/functions/functionTemplates.js
```

如果需要新校验规则，再改：

```text
backend/src/forms/formValidator.js
```

### 更换 AI API

如果仍兼容 `/v1/chat/completions`：

```text
只改 backend/.env
```

如果不兼容：

```text
主要改 backend/src/agents/agentClient.js
```

### 接入产品查询

主要新增：

```text
backend/src/db/productRepository.js
```

并在用户确认表格后进入产品匹配流程。

### 接入计算逻辑

主要新增：

```text
backend/src/calculation/
```

计算应该由程序完成，不交给 AI。

## 十六、当前验证结果

已验证：

```text
npm run build
GET /api/users
GET /api/functions
GET /api/users/zhangsan/permissions
POST /api/chat
```

`POST /api/chat` 已能返回：

```text
session_id
assistant_reply
form_data
missing_fields
status
```
