# fat-notes-core Agent 规范

## antd：禁止使用过时 API

项目使用 **antd 6.x**。编写或修改 UI 代码时：

1. **不要使用** antd 已标记 `@deprecated` 的 props / 组件写法；它们会在控制台产生 Warning，并将在 v7 移除。
2. 新增代码直接使用替换 API；改动已有代码时，顺手把同文件内的过时用法一并改掉。
3. 以官方迁移文档为准：https://ant.design/docs/react/migration-v6

### 本仓库常见替换（优先记住）

| 组件 | 过时 | 替换为 |
| --- | --- | --- |
| `Alert` | `message` | `title` |
| `Modal` / `Drawer` | `maskClosable` | `mask={{ closable }}`（无遮罩时用 `mask={false}`） |
| `Modal` / `Drawer` | `destroyOnClose` | `destroyOnHidden` |
| `Modal` / `Drawer` | `bodyStyle` / `maskStyle` / `headerStyle` 等 | `styles.body` / `styles.mask` / `styles.header` 等 |
| `Notification` | `message` | `title` |
| `Select` 等 | `dropdownMatchSelectWidth` | `popupMatchSelectWidth` |
| `Select` 等 | `dropdownRender` / `onDropdownVisibleChange` | `popupRender` / `onOpenChange` |
| `Collapse` | `expandIconPosition` | `expandIconPlacement` |
| `Tag` | `bordered={false}` | `variant="filled"` |
| `Card` / `Input` / `Select` 等 | `bordered` | `variant`（如 `borderless` / `outlined`） |
| `Popover` / `Tooltip` | `showArrow` / `overlayClassName` | `arrow` / `classNames.root` |
| `Space` | `direction` / `split` | `orientation` / `separator` |
| `Spin` | `tip` | `description` |

### 注意

- 业务配置字段名（如 block 的 `options.modal.maskClosable`）可以保留；**传给 antd 组件时**必须映射成新 API。
- 封装组件（如 `FatModal`）若兼容旧 prop，内部应转换成新 API，且**不要把过时 prop 再透传给 antd**。
- 不确定时查 antd 类型定义中的 `@deprecated` 注释，或上述迁移文档，不要凭记忆沿用 v4/v5 写法。
