# 团队 Coding SOP

## 1. 适用范围

本 SOP 适用于本仓库的全栈项目开发，覆盖需求拆分、GitHub 协作、Codex 辅助开发、开发自测、PR Review、合并和问题定位。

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

## 3. 角色职责

- 业务负责人：定义需求背景、业务目标和验收标准。
- 技术负责人：拆分任务、确认技术方案、处理架构和风险问题。
- 开发者：按 Issue 开发、使用 Codex 辅助、完成自测并提交 PR。
- Reviewer：审查代码质量、范围边界、测试证据和潜在风险。
- 测试团队：基于验收标准进行测试，记录缺陷和回归结果。
- 发布负责人：执行发布、记录版本、处理回滚和线上问题定位。

## 4. GitHub 协作流程

标准流程：

```text
Issue -> 创建分支 -> 开发和自测 -> Commit -> Push -> Pull Request -> Review -> 合并 main -> 测试验收 -> 发布
```

禁止流程：

```text
直接修改 main -> 直接 push -> 无 Review -> 无测试记录
```

### 4.1 main 分支保护

`main` 是稳定主分支，必须开启分支保护规则。

GitHub 设置路径：

```text
Repository -> Settings -> Branches -> Add branch protection rule
```

基础配置：

- `Branch name pattern` 填写 `main`。
- 勾选 `Require a pull request before merging`。
- 勾选 `Require approvals`，审批人数设置为 `1`。
- 勾选 `Dismiss stale pull request approvals when new commits are pushed`。
- 勾选 `Require conversation resolution before merging`。
- 勾选 `Do not allow bypassing the above settings`。

暂不启用：

- `Require status checks to pass before merging`。

等项目接入 GitHub Actions 后，再要求 CI 通过才能合并。

## 5. Issue 创建规范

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

## 6. 分支命名规范

从 `main` 拉新分支：

```bash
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

## 7. Commit 规范

使用简洁、可读的提交信息：

```text
feat: add login page
fix: handle empty ROI input
docs: add coding SOP
chore: configure GitHub Actions
test: add calculator tests
refactor: split calculation service
```

每次 commit 应该表达一个相对完整的小变更，避免一次提交混入多个无关修改。

## 8. Codex 使用规范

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
- 做了哪些验证
- 哪些地方存在风险或未覆盖

## 9. 开发自测规范

详细规范见 `docs/TESTING_STANDARD.md`。

提交 PR 前，开发者必须完成：

- 代码能运行
- 核心流程已手动验证
- 必要的 lint、test、build 已执行
- 对 loading、empty、error、重复提交等边界状态有检查
- 如涉及接口，正常参数和异常参数都已验证

## 10. PR 提交规范

每个 PR 必须包含：

- 关联 Issue
- 本次改动内容
- 自测结果
- 截图或接口验证证据
- 风险点
- 是否涉及数据库变更
- 是否涉及环境变量变更

PR 标题建议：

```text
feat: add login flow
fix: handle invalid calculation input
docs: add coding SOP
```

### 10.1 创建 PR 流程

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

## 11. Review 规范

Reviewer 重点检查：

- 改动是否符合 Issue 范围。
- 是否有无关文件或无关重构。
- 前端是否符合 `docs/FRONTEND_CODE_STANDARD.md`。
- 后端是否符合 `docs/BACKEND_CODE_STANDARD.md` 或当前项目既有风格。
- 是否完成开发自测。
- 是否存在安全、权限、数据一致性或回滚风险。

## 12. 合并规范

- 不直接 push 到 `main`。
- PR 至少 1 人 Review 后再合并。
- 有 CI 后，CI 不通过不得合并。
- 合并后删除远程功能分支。
- 发布前记录本次合并的 PR 列表。

### 12.1 PR 合并后的本地同步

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

## 13. 问题定位规范

出现问题后按顺序排查：

```text
问题现象 -> 当前版本 -> Release -> PR -> Issue -> Commit -> 日志 -> 数据变更
```

定位时需要记录：

- 发现时间
- 影响范围
- 复现步骤
- 最近相关 PR
- 初步原因
- 修复分支
- 回归验证结果

## 14. 部署环境

部署流程待补充。当前先将问题清单维护在 `docs/DEPLOYMENT.md`。
