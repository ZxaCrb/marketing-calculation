# 前端代码生成规范

## 1. 技术栈

- React 18
- Vite 5
- react-router-dom v6
- Ant Design 5
- Less

## 2. 基础原则

- 优先遵循项目已有目录结构、代码风格和命名方式。
- 页面和组件使用函数组件和 React Hooks。
- UI 能用 Ant Design 实现的，优先使用 Ant Design。
- 样式写在独立 `index.less` 文件中，减少内联样式。
- 不生成无用代码、无用注释、无用依赖和未使用变量。
- 页面必须考虑 loading、empty、error 和操作反馈。

## 3. 目录规范

页面统一放在 `src/pages` 下：

```text
src/pages/
└── PageName/
    ├── index.jsx
    ├── index.less
    └── components/
```

通用组件统一放在 `src/components` 下：

```text
src/components/
└── ComponentName/
    ├── index.jsx
    └── index.less
```

约定：

- 页面目录使用 PascalCase。
- 组件目录使用 PascalCase。
- 页面入口文件命名为 `index.jsx`。
- 页面样式文件命名为 `index.less`。
- 页面内部私有组件放在当前页面的 `components` 目录中。
- 多页面复用组件再提升到 `src/components`。

## 4. React 规范

- 不使用 Class 组件。
- 不在组件中堆复杂业务逻辑，复杂逻辑拆成函数或自定义 Hook。
- 组件名称使用 PascalCase。
- 事件函数使用 `handle` 前缀，例如 `handleSubmit`。
- 布尔变量使用 `is`、`has`、`can` 前缀。

## 5. 路由规范

- 使用集中式路由配置。
- 路由配置统一维护在 `src/router`。
- 新增页面时同步补充路由。
- 路由路径使用小写短横线，例如 `/user-center`。
- 页面跳转优先使用 `useNavigate`。

## 6. Ant Design 规范

- 表单优先使用 `Form` 体系。
- 弹窗确认、删除等操作必须有明确反馈。
- 请求中的按钮展示 loading 状态。
- 表格列配置尽量独立，不把复杂 JSX 全部堆在 `return` 中。

## 7. Less 规范

- 每个页面或组件使用独立 `index.less`。
- 样式命名使用页面或组件名作为根类名。
- 减少内联样式。
- 不使用全局标签选择器污染页面。
- Less 嵌套建议不超过 3 层。
- Flex 布局使用 `flex-end`，避免使用兼容性不稳定的 `end`。

## 8. 请求与状态

请求必须处理：

- loading
- 请求失败反馈
- 返回值默认值兜底
- 空数据状态
- 提交中状态
- 操作成功和失败反馈

不要在 JSX 中直接写复杂数据处理逻辑。

## 9. 组件拆分

适合拆分：

- JSX 结构过长。
- 某块 UI 可复用。
- 某块 UI 有独立状态或交互。
- 表格筛选区、列表项、详情区、弹窗表单等边界清晰。

不建议拆分：

- 只使用一次且非常简单。
- 拆分后 props 传递复杂度明显增加。
- 为拆分而拆分，导致文件数量过多。

## 10. 生成检查清单

- 是否符合 React 18 函数组件写法。
- 是否使用集中式路由。
- 是否优先使用 Ant Design 5。
- 是否将样式放到独立 `index.less`。
- 是否避免大量内联样式。
- 是否处理 loading、empty、error 状态。
- 是否存在未使用变量或 import。
- 是否命名清晰、目录合理。
- 是否没有引入不必要依赖。
- 是否与项目现有代码风格一致。
