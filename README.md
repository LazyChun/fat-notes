# FatNotes

[English](./README.en.md) · [官网](https://lazychun.github.io/fat-notes-home) · [功能总览](https://lazychun.github.io/fat-notes-home/docs/guides/features) · [下载 Windows 版](https://lazychun.github.io/fat-notes-home/download)

**让知识真正流动起来。** FatNotes（肥宅笔记）是本地优先的 Windows 桌面工作台。侧栏里的 Agent 看得到当前笔记、看板和知识库：它会自己思考、调用工具，并直接改页面上的块和查询。

本地优先 · 无需注册 · 数据留在你的电脑 · Windows 10+

<p align="center">
  <img src="docs/images/readme/ai-assistant.png" alt="侧栏 Agent 停在流量看板旁，展开思考步骤，并创建图表卡片" width="920">
</p>

<p align="center"><i>侧栏 Agent 对着当前看板说话：展开思考步骤，创建图表，再按你的补充去绑数据。</i></p>

## 它把这些事放在一起做

| 分开做的时候 | 在 FatNotes 里 |
| --- | --- |
| 笔记写完就沉下去，数字还在 Excel 里 | 笔记、表格、图表、表单放在**同一页**，改一处，相关联的块一起变 |
| 做张报表要开数据库客户端、再截图贴回文档 | 直连 SQLite / MySQL / PostgreSQL 等，查询结果直接变成看板 |
| 重复的整理、转换、提醒靠手工 | 可视化流程把「查询 → 转换 → 通知 → 写入」串成可执行工作流 |
| AI 只是一个聊天气泡，碰不到你的页面 | Agent 读当前看板和知识库，创建图表、补 SQL，并调用 MCP 和技能 |

五件事撑起整个工作台：

- **Agent** — 看得到当前页面；策略、技能、MCP；多轮调用工具并改工作台
- **块级画布** — 60+ 种块，拖拽布局
- **数据看板** — 多数据源、筛选联动
- **流程自动化** — 条件、循环、定时；Agent 也可以作为一个节点接进去
- **插件** — 运行时加载，重能力按需安装，宿主保持轻

---

## Agent：看得到页面，也能动手

它停在工作台右侧，`Ctrl + K` →「打开 Chat」即可唤起。思考步骤可以展开。你让它建一张流量折线图，它会创建块并说明类型、位置和数据绑定；接着可以补 SQL、改图表，或调用已经接入的 MCP 工具和技能。

策略在 AI 设置里保存，对话里直接选用：

- **工具选择**：顺序执行、选最匹配的一个，或并行调用
- **任务拆解**：整段执行，或自动拆成子任务
- **结果处理**：直接返回，或再汇总成一段
- **停止条件**，以及最大迭代次数（1–50）

同一套 Agent 也能拖进流程画布，和 LLM、问题分类、知识检索串成一条思维流程，结果写回页面上的块。向量库和 OCR 由 [AI 基座](https://lazychun.github.io/fat-notes-home/docs/plugins/fat-ai-base) 按需安装。

## 笔记和看板在同一页

<p align="center">
  <img src="docs/images/readme/notebook.png" alt="笔记页：Markdown、富文本卡片、周报模板和配色笔记排在同一块画布上" width="920">
</p>

<p align="center"><i>同一页里：Markdown、富文本卡片、周报模板。页面由可拖拽的「块」拼出来，Agent 的修改直接落在这些块上。</i></p>

## 数据看板：查询结果直接长成图

同一份数据可以同时驱动数字卡、趋势、排行、蜂群、仪表盘、饼图和明细表。下面这页展廊里的图，都由同一份销售订单查询驱动。

<p align="center">
  <img src="docs/images/readme/charts-display.png" alt="图表展廊：数字卡、折线、柱状、面积、排行、蜂群、仪表盘、饼图和数据表" width="920">
</p>

时间范围一改，整页图表一起刷新。快捷区间（今天 / 最近 N 分钟 / 最近 N 小时）和绝对时间可以随时切换。

<p align="center">
  <img src="docs/images/readme/time-filter.gif" alt="时间过滤器联动：切换时间范围后，页面上的图表一起刷新" width="920">
</p>

数据库和表格也不用另开软件。左侧是内置的库管理（SQLite、MySQL、PostgreSQL、MariaDB、TimescaleDB），右侧是嵌在笔记里的电子表格，公式和多页签可以直接维护业务表。

<p align="center">
  <img src="docs/images/readme/db-manager.png" alt="数据库管理器：浏览已连接数据源的表结构与数据" width="48%">
  <img src="docs/images/readme/univer-sheet.png" alt="电子表格块：在笔记页里维护带公式的费用明细" width="48%">
</p>

Excel / Word / PPT / PDF 也能解析成结构化数据，再交给看板或 AI。

## 流程：拖成一条会自己跑的线

流程画布把任务拆成节点。条件、循环、查库、HTTP、代码、屏幕操作、定时任务都可以连在一起，Agent 也可以作为一个节点接进去。跑完的结果写回页面上的块，并可以弹出通知。

<p align="center">
  <img src="docs/images/readme/flow.png" alt="流程画布：异常告警处理流程，从分支判断连到 HTTP、代码执行和结果通知" width="920">
</p>

下面这条演示：填入 Unix 时间戳，点一次运行，转换结果回填到文本块。同样的接法可以套到日志清洗、定时抓取和超期提醒上。

<p align="center">
  <img src="docs/images/readme/flow-run.gif" alt="流程运行：输入时间戳后，结果自动回填到页面上的文本块" width="920">
</p>

ETL DAG 本身也是画布上的一种块，可以和输入框、图表放在同一页，做成「输入 → 处理 → 可视化」的小应用。

## 图，和能把工作台变成另一款软件的插件

流程图、思维导图、关系图直接画在块里，双击即可编辑，适合把系统结构、业务流程和知识关联留在笔记旁边。

<p align="center">
  <img src="docs/images/readme/diagrams.png" alt="同一页上的流程图、思维导图和关系图" width="920">
</p>

插件按 VS Code 式的贡献点接入：活动栏、侧栏、自定义块、流程节点、命令和设置页。宿主保持零重型依赖，chromadb、Playwright 等都随插件安装。装上之后，FatNotes 可以是小说工作台、面试题库、工具箱、剪辑台或图片编辑器。

<p align="center">
  <img src="docs/images/readme/plugin-pen.png" alt="肥笔插件：小说项目的事件时间线与世界观侧栏" width="48%">
  <img src="docs/images/readme/plugin-interview.png" alt="IT 面试题库插件：按方向刷题，算法题可逐步演示" width="48%">
</p>

| 插件 | 装上之后 |
| --- | --- |
| [肥笔 FatPen](https://lazychun.github.io/fat-notes-home/docs/plugins/fat-pen) | 卷 / 章 / 大纲、世界观、地图工坊、取名与风格设定 |
| [IT 面试题库](https://lazychun.github.io/fat-notes-home/docs/plugins/fat-it-interview) | 按方向刷题，算法逐步演示，部分代码块可直接运行 |
| [工具箱 FatTools](https://lazychun.github.io/fat-notes-home/docs/plugins/fat-tools) | 126 个本地小工具，文本、编码、开发、文件 |
| [肥图表 / 关系与流程图](https://lazychun.github.io/fat-notes-home/docs/plugins) | 趋势与仪表盘等图表块；流程图、思维导图、关系图 |
| [肥剪 / 肥图 / 肥音](https://lazychun.github.io/fat-notes-home/docs/plugins) | 多轨剪辑、图层修图、五线谱与钢琴卷帘 |
| [AI 基座 / 浏览器控制](https://lazychun.github.io/fat-notes-home/docs/plugins) | 知识库、知识检索节点与 OCR；Playwright 浏览器自动化节点 |

更多插件见 [插件总览](https://lazychun.github.io/fat-notes-home/docs/plugins)。

## 块类型一览

| 分类 | 代表块 |
| --- | --- |
| 文档 | 文本、Markdown、富文本、代码（Monaco）、Excel、Word、PPT、PDF |
| 图表 | 折线、饼图、雷达、热力、K 线、树图、桑基、漏斗等（ECharts） |
| 媒体 | 图片、视频、音频、走马灯、IFrame、二维码 |
| 表单 | 输入、日期、开关、选择、滑块、颜色、上传、穿梭框、级联 |
| 布局 | 分组、面板、页签、分割、主面板 / 侧栏 / 状态栏 / 菜单栏 |
| 数据 | 数据源、表格、过滤器、时间过滤器、爬虫、ETL DAG |
| 其他 | 终端、拓扑、流程图、泳道、思维卡片、屏幕任务、定时、变量、弹框 |

另外还有：全局搜索（内置 ripgrep）、中英界面、应用内更新、自定义无边框窗口。首次需要媒体转码时，会按需下载 ffmpeg。

截图来自当前版本的演示工作空间，界面会随版本略有变化。完整导览见 [功能总览](https://lazychun.github.io/fat-notes-home/docs/guides/features)。

## 安装

前往 [下载页](https://lazychun.github.io/fat-notes-home/download) 获取当前 Windows 安装包。系统要求：Windows 10 及以上，需 WebView2 运行时（Win10 / 11 一般已自带）。安装后选一个本地目录作为工作空间，笔记、附件和配置都写在这个目录里。

安装包由个人开发者发布，暂未购买商业代码签名证书。首次运行时 Windows SmartScreen 可能提示「Windows 已保护你的电脑」，可以这样继续：

1. 在警告里点「更多信息」→「仍要运行」
2. 或先右键安装包 →「属性」→ 勾选「解除锁定」→「确定」，之后再运行

## 从源码运行

适合改 FatNotes 本身。只用软件的话，安装包即可，不必配这套环境。

- Windows 10+（WebView2）
- Python **3.12.3**（不要用 3.13+，`cgi` 模块已移除）
- Node.js ≥ 18

```bash
npm install
pip install -r requirements.txt
```

两个终端：

```bash
# 终端 1：前端 watch，输出到 dist/static/web
npm run dev

# 终端 2：开发模式启动桌面应用（PowerShell）
$env:PY_MODE='dev'; python src/main.py
```

开发模式下 FastAPI 热重载，webpack 增量构建，Bottle（默认 `:8888`）直接伺服前端。CMD 请用 `set PY_MODE=dev && python src/main.py`。端口被占用时会自动换一个可用端口，实际后端端口写入 `window.__FAT_SERVER_PORT__`。

生产打包：

```bash
pack.bat
```

依次完成前端构建、版本号写入、PyInstaller 打包、Inno Setup 6 生成 `dist/FatNotes-Setup-<版本>.exe`。打包机需要安装 [Inno Setup 6](https://jrsoftware.org/isdl.php)。

### 架构

```
┌─────────────────────────────────────────────┐
│              pywebview (WebView2)           │  桌面窗口
├─────────────────────────────────────────────┤
│  React 18 + antd 6 + Redux Toolkit          │  前端（Bottle，默认 :8888）
│  pluginSdk：Module Federation 运行时加载     │
├─────────────────────────────────────────────┤
│  FastAPI（默认 :8022）+ 40+ Python services  │  业务后端
│  engine/BlockFlowEngine                     │  流程执行
├─────────────────────────────────────────────┤
│  extensions/                                 │  运行时插件
│  ├── bespokePlugins/{local,remote}/<id>/    │
│  └── collections/ · queries/                │
└─────────────────────────────────────────────┘
```

| 层 | 技术 |
| --- | --- |
| 桌面壳 | pywebview 6（WebView2）、Win32 API |
| 后端 | Python 3.12、FastAPI、Uvicorn、Bottle、SQLite |
| 前端 | React 18、Redux Toolkit、react-intl、antd 6 |
| 编辑与表格 | Monaco、Slate、Univer |
| 图表与画布 | ECharts 6、AntV X6、GridStack |
| 插件 | @module-federation/runtime |
| 打包 | Webpack 5、PyInstaller、Inno Setup |

### 目录

```
fat-notes/
├── src/
│   ├── main.py            # 入口：窗口 + FastAPI + Bottle
│   ├── engine/            # BlockFlowEngine
│   ├── services/          # 后端服务
│   └── frontend/          # React：块组件、插件 SDK、i18n
├── extensions/            # 运行时插件与查询
├── installer/             # Inno Setup 脚本
├── docs/images/readme/    # 本 README 使用的界面截图
├── FatNotes.spec
└── pack.bat
```

### 写一个插件

```bash
npx fat-notes-extension-cli create my-plugin
```

插件在 `activate(sdk)` 里拿到 `FatNotesPluginSDK`，可以注册块类型、流程节点和界面贡献点。`fn-ext pack` 产出的 zip 在应用内「扩展 → 高级定制插件」中安装。说明见 [插件开发文档](https://lazychun.github.io/fat-notes-home/docs/plugin-dev)。

## License

[AGPLv3](./LICENSE) © lazychun
