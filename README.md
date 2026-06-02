# Marketing Calculation

营销测算项目，用于整理投放预算、线索成本、转化率、收入、ROI 等关键指标。

## 项目结构

- `backend/`: Express 后端，负责代理 AI 调用，保护 API Key
- `frontend/`: React 前端，提供营销测算 AI 问答原型
- `docs/`: 测算口径、业务假设、方案说明
- `data/`: 原始数据、导入模板、测算样例

详细文件说明见：

- `docs/project-files.md`

## 本地启动

1. 安装依赖：

   ```bash
   npm install
   ```

2. 配置后端环境变量：

   ```bash
   copy backend\.env.example backend\.env
   ```

   然后在 `backend/.env` 中填写 `AI_API_KEY`。

3. 启动前后端：

   ```bash
   npm run dev
   ```

4. 打开：

   ```text
   http://localhost:5173
   ```

## 核心指标

- 曝光量
- 点击量
- 点击率
- 平均点击成本
- 获客成本
- 转化率
- 客单价
- 收入
- 毛利
- ROI

## 初始目标

1. 明确营销测算口径。
2. 建立预算、转化、收入、利润的计算模板。
3. 后续可扩展为网页工具、Excel 模板或数据分析脚本。
