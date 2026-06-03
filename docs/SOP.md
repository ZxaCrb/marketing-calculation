# 团队 Coding SOP

## 1. 适用范围

本 SOP 适用于本仓库的全栈项目开发，覆盖从需求出现、Issue 拆分、GitHub 协作、Codex 辅助开发、开发自测、PR Review、合并、测试验收、发布和问题定位的完整流程。

这份文档同时服务两类对象：

- 使用者：知道有需求时从哪里开始、怎么管理项目、怎么提交代码。
- Codex / AI：知道生成代码时必须遵守哪些边界、技术栈、验证和交付规则。

当前约定：

- 前端：React 18 + Vite 5 + react-router-dom v6 + Ant Design 5 + Less
- 后端：Node.js 项目为当前仓库实现；如接入 Java 后端模块，参考 `docs/BACKEND_CODE_STANDARD.md`
- 协作平台：GitHub
- 主分支：`main`
- 部署流程：待补充，见 `docs/DEPLOYMENT.md`

## 2. 核心原则

- 所有需求、Bug、代码变更都要能追踪到 Issue、PR 和 Commit。
- `main` 分支保持可运行，不直接在 `main` 上开发新功能。
- 每个分支只解决一个明确任务，避免多个需求混在一个 PR。
- Codex 只能围绕当前 Issue 工作，不随意重构无关模块。
- 开发者提交 PR 前必须完成自测，测试团队验收不能替代开发自测。
- AI 不能私自更换技术栈、写死数据、伪造验证结果或跳过项目既有规范。

## 3. 角色职责

- 业务负责人：定义需求背景、业务目标和验收标准。
- 技术负责人：拆分任务、确认技术方案、处理架构和风险问题。
- 开发者：按 Issue 开发、使用 Codex 辅助、完成自测并提交 PR。
- Reviewer：审查代码质量、范围边界、测试证据和潜在风险。
- 测试团队：基于验收标准进行测试，记录缺陷和回归结果。
- 发布负责人：执行发布、记录版本、处理回滚和线上问题定位。

## 4. 使用者总流程

当你出现一个需求时，不要先让 Codex 直接写完整项目，也不要直接在 VS Code 里裸改。先判断需求属于哪一类。

### 4.1 新建完整项目

适用于从 0 开始做一个新产品、新系统或新工具。

流程：

```text
明确目标 -> 写项目说明 -> 创建 GitHub 仓库 -> 初始化项目 -> 建立 SOP 和模板 -> 拆分 MVP Issue -> 按 Issue 开发 -> PR 合并 -> 测试验收 -> 发布
```

使用者要先写清：

- 项目目标：这个项目解决什么问题。
- 目标用户：谁会使用。
- 核心场景：用户最重要的 1 到 3 个操作流程。
- MVP 范围：第一版必须包含什么。
- 非 MVP 范围：第一版明确不做什么。
- 技术栈：前端、后端、数据库、部署方式。
- 验收标准：什么情况算第一版可用。

最小启动文档：

```text
项目名称：
项目目标：
目标用户：
核心场景：
MVP 范围：
暂不实现：
主要页面：
主要接口：
主要数据：
验收标准：
风险和未知项：
```

完成项目说明后，再创建 GitHub 仓库并初始化：

```bash
git init -b main
git add .
git commit -m "chore: initial commit"
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

新项目第一批 Issue 建议包含：

- 项目脚手架和目录结构
- 前端基础布局
- 后端基础服务
- 数据库初始化
- 登录或权限
- 核心业务功能
- 开发自测和部署说明

### 4.2 修改已有项目

适用于给现有系统新增功能、修 Bug、改交互、重构、补文档或调整配置。

流程：

```text
同步 main -> 创建 Issue -> 确认影响范围 -> 创建分支 -> 让 Codex 阅读相关代码 -> 实现 -> 自测 -> Commit -> Push -> PR -> Review -> 合并 -> 本地同步
```

每次修改前先执行：

```bash
git checkout main
git pull
```

再从 `main` 创建任务分支：

```bash
git checkout -b feat/123-login
```

如果只是文档：

```bash
git checkout -b docs/123-update-sop
```

修改已有项目时必须先确认：

- 这次改动对应哪个 Issue。
- 会影响哪些页面、接口、数据表、配置或权限。
- 是否涉及环境变量。
- 是否涉及数据库变更。
- 是否影响已有用户流程。
- 是否需要测试团队回归。

禁止：

- 直接在 `main` 上改。
- 一次 PR 同时做多个需求。
- 为了修一个小问题顺手大规模重构。
- 没有 Issue、没有自测、没有 PR 描述就合并。

### 4.3 使用 Codex 前的提问模板

```text
请先阅读当前项目结构和相关文件。

当前 Issue：
#123：这里写 Issue 标题。

任务：
只实现本 Issue 的内容。

范围：
- 允许修改哪些页面、接口、模块或文档

限制：
- 不要修改无关文件
- 不要重构无关模块
- 不要更换技术栈
- 不要引入新依赖，除非先说明必要性
- 不要写死业务数据或接口返回

验收标准：
1.
2.
3.

验证：
请运行必要的 lint、test、build。
如涉及页面，请启动服务并手动验证核心流程。
```

## 5. GitHub 协作流程

标准流程：

```text
Issue -> 创建分支 -> 开发和自测 -> Commit -> Push -> Pull Request -> Review -> 合并 main -> 测试验收 -> 发布
```

禁止流程：

```text
直接修改 main -> 直接 push -> 无 Review -> 无测试记录
```

### 5.1 main 分支保护

`main` 是稳定主分支，建议开启分支保护规则。

GitHub 设置路径：

```text
Repository -> Settings -> Branches -> Add branch protection rule
```

基础配置：

- `Branch name pattern` 填写 `main`。
- 勾选 `Require a pull request before merging`。
- 需要团队 Review 时，勾选 `Require approvals`，审批人数设置为 `1`。
- 勾选 `Dismiss stale pull request approvals when new commits are pushed`。
- 勾选 `Require conversation resolution before merging`。

暂不启用：

- `Require status checks to pass before merging`。

等项目接入 GitHub Actions 后，再要求 CI 通过才能合并。

## 6. Issue 创建规范

每个功能、Bug、重构、配置变更都应创建 Issue。

Feature Issue 必须包含：

- 背景：为什么做。
- 目标：本次要完成什么。
- 范围：包含什么，不包含什么。
- 验收标准：什么情况算完成。
- 技术注意：接口、页面、数据、权限、兼容性等。
- 验证方式：开发者需要怎么自测。

Bug Issue 必须包含：

- 现象：用户或测试看到的问题。
- 复现步骤：如何稳定复现。
- 预期结果：本来应该怎样。
- 实际结果：现在实际怎样。
- 影响范围：影响哪些页面、接口或用户。
- 附件：截图、日志、接口返回、环境信息。

## 7. 分支命名规范

从 `main` 拉新分支：

```bash
git checkout main
git pull
git checkout -b feat/123-login
```

命名规则：

- `feat/123-login`：新功能
- `fix/138-roi-empty-input`：Bug 修复
- `docs/150-sop-v1`：文档
- `chore/160-ci-config`：工程配置
- `refactor/170-split-service`：重构

建议带 Issue 编号，方便追踪。

## 8. Commit 规范

使用简洁、可读的提交信息：

```text
feat: add login page
fix: handle empty ROI input
docs: add coding SOP
chore: configure GitHub Actions
test: add calculator tests
refactor: split calculation service
```

每次 commit 应表达一个相对完整的小变更，避免一次提交混入多个无关修改。

提交前检查：

```bash
git status
git diff --stat
```

确认没有混入无关文件后再提交：

```bash
git add .
git commit -m "feat: add login page"
```

## 9. Codex / AI 使用规范

详细规范见 `docs/CODEX_USAGE.md`。

每次让 Codex 写代码前，至少说明：

- 背景
- 当前 Issue
- 修改范围
- 不允许修改的内容
- 验收标准
- 需要运行的验证命令

Codex 完成后必须输出：

- 修改了哪些文件
- 关键行为变化
- 做了哪些验证
- 哪些地方存在风险或未覆盖

AI 生成代码必须遵守：

- 不更换技术栈。
- 不使用写死数据冒充真实功能。
- 不伪造接口、测试、构建或截图结果。
- 不删除或覆盖用户未提交改动。
- 不在没有说明原因的情况下引入新依赖。
- 不为了通过表面验收而隐藏错误。

## 10. 开发自测规范

详细规范见 `docs/TESTING_STANDARD.md`。

提交 PR 前，开发者必须完成：

- 代码能运行。
- 核心流程已手动验证。
- 必要的 lint、test、build 已执行。
- 对 loading、empty、error、重复提交等边界状态有检查。
- 如涉及接口，正常参数和异常参数都已验证。
- 如涉及数据库，新增、更新、删除和异常回滚已验证。

## 11. PR 提交规范

每个 PR 必须包含：

- 关联 Issue。
- 本次改动内容。
- 自测结果。
- 截图或接口验证证据。
- 风险点。
- 是否涉及数据库变更。
- 是否涉及环境变量变更。

PR 标题建议：

```text
feat: add login flow
fix: handle invalid calculation input
docs: add coding SOP
```

### 11.1 创建 PR 流程

开发完成并推送分支后，在 GitHub 创建 PR：

```bash
git status
git add .
git commit -m "docs: update SOP PR flow"
git push -u origin docs/2-pr-flow
```

GitHub 页面中确认：

```text
base: main
compare: 当前功能分支
```

PR 描述中必须写清：

- 关联 Issue，例如 `Closes #2`。
- 本次改动。
- 验证方式。
- 风险点。
- 是否涉及数据库变更。
- 是否涉及环境变量变更。

如果 PR 描述中写了 `Closes #2`，当 PR 合并后，GitHub 会自动关闭对应 Issue。

## 12. Review 规范

Reviewer 重点检查：

- 改动是否符合 Issue 范围。
- 是否有无关文件或无关重构。
- 前端是否符合 `docs/FRONTEND_CODE_STANDARD.md`。
- 后端是否符合 `docs/BACKEND_CODE_STANDARD.md` 或当前项目既有风格。
- 是否完成开发自测。
- 是否存在安全、权限、数据一致性或回滚风险。
- 是否存在 AI 常见问题：写死数据、伪造成功、绕过接口、技术栈漂移。

## 13. 合并规范

- 不直接 push 到 `main`。
- PR 通过必要 Review 后再合并。
- 有 CI 后，CI 不通过不得合并。
- 合并后删除远程功能分支。
- 发布前记录本次合并的 PR 列表。

### 13.1 PR 合并后的本地同步

PR 在 GitHub 页面合并后，开发者需要把最新 `main` 同步回本地：

```bash
git checkout main
git pull
git branch -d docs/2-pr-flow
```

命令含义：

- `git checkout main`：切回主分支。
- `git pull`：拉取 GitHub 上最新的 `main`。
- `git branch -d docs/2-pr-flow`：删除已经合并完成的本地分支。

如果分支名称不同，将 `docs/2-pr-flow` 替换为实际分支名。

## 14. 问题定位规范

出现问题后按顺序排查：

```text
问题现象 -> 当前版本 -> Release -> PR -> Issue -> Commit -> 日志 -> 数据变更
```

定位时需要记录：

- 发现时间。
- 影响范围。
- 复现步骤。
- 最近相关 PR。
- 初步原因。
- 修复分支。
- 回归验证结果。

定位常用命令：

```bash
git log --oneline --decorate -20
git show <commit>
git diff <old_commit> <new_commit>
```

## 15. 部署环境

部署流程待补充。当前先将问题清单维护在 `docs/DEPLOYMENT.md`。
