# FatNotes

本地优先的块级笔记与低代码工作台 —— 笔记、仪表盘、自动化流程、AI 助手，全部集成在一个 Windows 桌面应用中。

## 核心特性

### 块级画布

以「块（Block）」为基本单位自由搭建页面，基于 GridStack 拖拽布局，内置 60+ 块类型：

- **文档**：文本、Markdown、富文本（Slate）、代码（Monaco）、Excel（Univer）、Word、PPT、PDF
- **图表**：折线、饼图、雷达、热力、K 线、树图、矩形树图、桑基、漏斗、象形柱、主题河流（ECharts）
- **媒体**：图片、视频、音频、走马灯、IFrame、二维码
- **表单与控件**：输入框、日期、开关、单选、多选、下拉、滑块、颜色选择器、上传、穿梭框、级联选择
- **布局**：分组、面板、页签、分割面板、主面板 / 侧栏 / 状态栏 / 菜单栏
- **数据**：数据源、表格、过滤器、时间过滤器、爬虫、ETL DAG
- **其他**：终端（xterm）、拓扑图、流程图、泳道图、思维卡片、屏幕任务、时钟任务、变量、弹框 / 抽屉 / 通知

### 流程引擎

`BlockFlowEngine`（Python）配合画布编排，把块、动作、事件、定时任务串成可执行的自动化工作流，流程图与 ETL DAG 均为内置块类型。

### AI 能力

- LLM 聊天（次级侧栏为聊天块保留位）、Agent、技能与记忆
- 知识库（RAG 检索）
- OCR / TTS / ASR
- MCP（Model Context Protocol）服务接入

### 数据能力

多数据源管理、查询 / 变更（Query / Mutation）、SQLite 存储、Excel / Word / PPT / PDF 解析（pandas、openpyxl、python-docx、python-pptx、pypdf）。

### 插件系统

基于 **Module Federation** 在运行时加载 bespoke 插件，插件可贡献块类型、流程节点、活动栏图标、侧边栏、面板页签、路由页、搜索提供者、AI 设置页、右键菜单等。宿主保持零重型依赖，chromadb / PaddleOCR / Playwright 等重量级能力均由插件按需安装。

### 体验细节

- 全局搜索（内置 ripgrep）
- 中英双语（react-intl + python-i18n，zh_CN / en_US）
- Frameless 自定义窗口（WebView2 + Win32 原生边框方案）
- 应用内自动更新（独立 updater 进程）
- 首次启动自动按需下载 ffmpeg 二进制（供媒体播放 / 转码节点使用）

## 架构

```
┌─────────────────────────────────────────────┐
│              pywebview (WebView2)           │  桌面窗口壳
├─────────────────────────────────────────────┤
│  React 18 + antd 6 + Redux Toolkit          │  前端（Bottle 伺服，默认 :8888）
│  pluginSdk: Module Federation 插件加载        │
├─────────────────────────────────────────────┤
│  FastAPI（默认 :8022）+ 40+ Python services  │  业务后端
│  engine/BlockFlowEngine                     │  流程执行引擎
├─────────────────────────────────────────────┤
│  extensions/                                 │  运行时插件目录
│  ├── bespokePlugins/{local,remote}/<id>/    │  高级插件
│  ├── collections/ · queries/                 │  扩展集合
└─────────────────────────────────────────────┘
```

- 前后端通过 HTTP（axios）通信，实际后端端口在启动时注入 `window.__FAT_SERVER_PORT__`
- 端口被占用时自动切换可用端口
- 后端服务包括：block / blocksboard / flow / ai / llm / agent / knowledgeBase / mcp / ocr / tts / asr / db / ds / spider / search / terminal / extension / plugin / update 等 40+ 个

## 技术栈

| 层          | 技术                                                       |
| ----------- | ---------------------------------------------------------- |
| 桌面壳      | pywebview 6（WebView2）、Win32 API（ctypes）               |
| 后端        | Python 3.12、FastAPI、Uvicorn、Bottle、SQLite（aiosqlite） |
| 前端框架    | React 18、Redux Toolkit、react-intl                        |
| UI 组件     | antd 6.x、@ant-design/icons、lucide-react                  |
| 编辑器      | Monaco Editor、Slate（富文本）、@uiw/react-md-editor       |
| 电子表格    | Univer（@univerjs/preset-sheets-core）                     |
| 图表        | ECharts 6、echarts-for-react                               |
| 画布 / 图形 | AntV X6、GridStack、@dnd-kit                               |
| 终端        | @xterm/xterm                                               |
| 插件        | @module-federation/runtime                                 |
| 打包        | Webpack 5、PyInstaller                                     |

## Windows SmartScreen 提示

FatNotes 安装包目前由个人开发者发布，暂未购买商业代码签名证书，首次运行安装包时 Windows 可能弹出「Windows 已保护你的电脑」蓝色警告。这是 SmartScreen 对未签名新软件的标准提示，不影响正常安装，两种方式均可继续：

**方式一：安装时直接放行**

1. 在警告弹窗中点击「更多信息」
2. 点击「仍要运行」

**方式二：提前解除锁定（推荐，之后运行不再弹窗）**

1. 右键安装包 →「属性」
2. 勾选「解除锁定」（General 选项卡底部）→「确定」

后续版本接入代码签名后，该提示会自动消失。

## 快速开始

### 环境要求

- Windows 10+（需 WebView2 运行时）
- Python **3.12.3**（请勿使用 3.13+，`cgi` 模块已被移除会报错）
- Node.js ≥ 18

### 安装依赖

```bash
# 前端依赖
npm install

# Python 依赖
pip install -r requirements.txt
```

### 开发运行

需要两个终端：

```bash
# 终端 1：前端 watch 构建（输出到 dist/static/web）
npm run dev

# 终端 2：以开发模式启动桌面应用（PowerShell）
$env:PY_MODE='dev'; python src/main.py
```

开发模式下：

- FastAPI 以 `reload=True` 启动，后端代码改动自动重载
- webpack watch 增量重建前端，Bottle UI 服务（默认 :8888）直接伺服 `dist/static/web`
- CMD 下请用 `set PY_MODE=dev && python src/main.py`

### 生产打包

```bash
pack.bat
```

一键完成：前端 `npm run build` → 版本号写入（`scripts/pack_version.py`）→ PyInstaller 打包主程序（`FatNotes.spec`）→ Inno Setup 6 打出安装包 `dist/FatNotes-Setup-<appVersion>.exe`（`installer/FatNotes.iss`）。打包机需安装 [Inno Setup 6](https://jrsoftware.org/isdl.php)。

## 目录结构

```
fat-notes/
├── src/
│   ├── main.py               # 应用入口：pywebview 窗口 + FastAPI + Bottle UI 服务
│   ├── engine/               # BlockFlowEngine 流程执行引擎
│   ├── services/             # Python 后端服务（40+）
│   ├── frontend/             # React 前端
│   │   ├── components/       # blocks（60+ 块组件）/ frame / common / plugin
│   │   ├── pluginSdk/        # 插件加载与 SDK（Module Federation）
│   │   ├── reducers/         # Redux
│   │   └── locales/          # 前端 i18n（zh_CN / en_US）
│   ├── locales/              # 后端 i18n
│   └── utils/
├── extensions/               # 运行时扩展目录（bespokePlugins / collections / queries）
├── installer/                # Inno Setup 安装脚本（FatNotes.iss）
├── scripts/                  # 打包辅助脚本
├── docs/                     # 文档（打包、Python 安装、插件设计）
├── webpack.*.ts              # webpack 配置（common / dev watch / prod）
├── FatNotes.spec             # PyInstaller 主程序打包配置
├── pack.bat                  # 一键打包脚本
└── requirements.txt
```

## 插件开发

使用 [fat-notes-extension-cli](../fat-notes-extension-cli/) 脚手架开发 bespoke 插件：

```bash
npx fat-notes-extension-cli create my-plugin
```

插件通过 `activate(sdk)` 获得 `FatNotesPluginSDK`，可注册块类型、流程节点、UI 贡献点等；构建产物 `release/<code>_v<version>.zip` 可直接在应用内「扩展 → 高级定制插件」中安装。详见脚手架仓库 README。

官方插件：

| 仓库            | 说明                                         |
| --------------- | -------------------------------------------- |
| fat-ai-base     | AI 重型能力（chromadb / PaddleOCR / OpenCV） |
| fat-browser-use | 浏览器自动化（Playwright）                   |

## License

[AGPLv3](./LICENSE) © lazychun
