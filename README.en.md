# FatNotes

[中文](./README.md) · [Website](https://lazychun.github.io/fat-notes-home/en/) · [Feature tour](https://lazychun.github.io/fat-notes-home/en/docs/guides/features) · [Download for Windows](https://lazychun.github.io/fat-notes-home/en/download)

**Make knowledge actually move.** FatNotes is a local-first desktop workspace for Windows. The sidebar Agent can see the note, dashboard, and knowledge base in front of you. It thinks, calls tools, and edits the blocks and queries on the page.

Local-first · No sign-up · Your data stays on your machine · Windows 10+

<p align="center">
  <img src="docs/images/readme/ai-assistant.png" alt="Sidebar Agent beside a traffic dashboard, with thinking steps expanded and a chart card created" width="920">
</p>

<p align="center"><i>The sidebar Agent talks to the dashboard on screen: it expands its thinking steps, creates a chart, and binds data when you ask.</i></p>

## What it puts in one place

| When the tools are separate | Inside FatNotes |
| --- | --- |
| Notes go quiet, and the numbers stay in Excel | Notes, tables, charts, and forms share **one page** and react to each other |
| A report means a database client, then a screenshot pasted back into a doc | Connect SQLite, MySQL, PostgreSQL, and more. Query results become dashboard widgets |
| Repetitive cleanup, conversion, and reminders are done by hand | A visual flow chains query → transform → notify → write |
| AI is a chat bubble that cannot touch the page | The Agent reads the current dashboard and knowledge base, creates charts, writes SQL, and calls MCP tools and skills |

Five pieces carry the workspace:

- **Agent** — sees the current page; strategies, skills, and MCP; multi-step tool use that edits the workspace
- **Block canvas** — 60+ block types, drag-and-drop layout
- **Dashboards** — multiple data sources, linked filters
- **Automation** — conditions, loops, and schedules; an Agent can also sit on the graph as a node
- **Plugins** — loaded at runtime; heavy features install on demand, and the host stays light

---

## An Agent that can see the page and change it

It lives on the right of the workspace. Open it with `Ctrl + K` → Open Chat. Thinking steps expand in the thread. Ask for a traffic line chart and it creates the block, then states the type, position, and data binding. Follow up to add SQL, change the chart, or call MCP tools and skills you have connected.

Strategies are saved in AI settings and chosen in the conversation:

- **Tool choice**: run in order, pick the best match, or call in parallel
- **Task decomposition**: run the request whole, or split it into subtasks
- **Result handling**: return the answer directly, or summarize it
- **Stop conditions**, and a max iteration count (1–50)

The same Agent can also be dropped onto the flow canvas and wired with an LLM, a question classifier, and knowledge retrieval. The result is written back into blocks on the page. The vector store and OCR install on demand with the [AI base plugin](https://lazychun.github.io/fat-notes-home/en/docs/plugins/fat-ai-base).

## Notes and dashboards on one page

<p align="center">
  <img src="docs/images/readme/notebook.png" alt="A note page: Markdown, rich-text cards, a weekly-report template, and colored notes on one canvas" width="920">
</p>

<p align="center"><i>One page: Markdown, rich-text cards, and a report template. Pages are assembled from draggable blocks, and the Agent writes its changes into them.</i></p>

## Dashboards: a query becomes the picture

One dataset can drive stat cards, trends, rankings, a hive, gauges, a pie, and a detail table at the same time. Every chart in this gallery is fed by the same sales-order query.

<p align="center">
  <img src="docs/images/readme/charts-display.png" alt="Chart gallery: stat cards, line, bar, area, rankings, hive, gauge, pie, and a data table" width="920">
</p>

Change the time range and the whole page refreshes. Quick ranges (today / last N minutes / last N hours) and an absolute range switch freely.

<p align="center">
  <img src="docs/images/readme/time-filter.gif" alt="Time filter: changing the range refreshes every chart on the page" width="920">
</p>

The database and the spreadsheet stay in the app. On the left, the built-in manager for SQLite, MySQL, PostgreSQL, MariaDB, and TimescaleDB. On the right, a spreadsheet block inside the note, with formulas and sheets for day-to-day tables.

<p align="center">
  <img src="docs/images/readme/db-manager.png" alt="Database manager browsing connected sources, tables, and rows" width="48%">
  <img src="docs/images/readme/univer-sheet.png" alt="Spreadsheet block: an expense sheet with formulas, edited inside a note" width="48%">
</p>

Excel, Word, PPT, and PDF can be parsed into structured data for a dashboard or for AI.

## Flows: draw the line, then let it run

The flow canvas splits a job into nodes. Conditions, loops, queries, HTTP, code, screen actions, and schedules connect on the same graph, and an Agent can be one of those nodes. Results write back into blocks on the page and can raise a notification.

<p align="center">
  <img src="docs/images/readme/flow.png" alt="Flow canvas: an alert-handling flow from branches to HTTP, code, and a result notification" width="920">
</p>

In this demo, a Unix timestamp goes in, the flow runs once, and the formatted time lands in a text block. The same pattern fits log cleanup, scheduled fetches, and overdue reminders.

<p align="center">
  <img src="docs/images/readme/flow-run.gif" alt="Flow run: a timestamp input is converted and written back into a text block" width="920">
</p>

An ETL DAG is itself a block. Place it next to inputs and charts and you get a small app: input → process → visualize.

## Diagrams, and plugins that turn the workspace into another app

Flowcharts, mind maps, and relation graphs are drawn inside blocks. Double-click to edit. System structure, a business process, and a knowledge link can sit next to the note they explain.

<p align="center">
  <img src="docs/images/readme/diagrams.png" alt="Flowchart, mind map, and relation graph on one page" width="920">
</p>

Plugins contribute the way a VS Code extension does: activity bar, sidebar, custom blocks, flow nodes, commands, and settings pages. The host keeps zero heavy dependencies — chromadb and Playwright arrive with the plugin that needs them. After that, FatNotes can be a novel studio, an interview bank, a toolbox, a video editor, or a photo editor.

<p align="center">
  <img src="docs/images/readme/plugin-pen.png" alt="FatPen plugin: a fiction project's event timeline and world-building sidebar" width="48%">
  <img src="docs/images/readme/plugin-interview.png" alt="IT interview plugin: questions by topic, with step-by-step algorithm demos" width="48%">
</p>

| Plugin | What you get |
| --- | --- |
| [FatPen](https://lazychun.github.io/fat-notes-home/en/docs/plugins/fat-pen) | Volumes, chapters, outline, world-building, map workshop, names, and style |
| [IT Interview](https://lazychun.github.io/fat-notes-home/en/docs/plugins/fat-it-interview) | Practice by topic, step through algorithms, and run some code blocks |
| [FatTools](https://lazychun.github.io/fat-notes-home/en/docs/plugins/fat-tools) | 126 local utilities for text, encoding, dev, and files |
| [FatCharts / FatDiagrams](https://lazychun.github.io/fat-notes-home/en/docs/plugins) | Trend and gauge blocks; flowchart, mind map, relation graph |
| [FatCut / FatPhoto / FatAudio](https://lazychun.github.io/fat-notes-home/en/docs/plugins) | Multi-track video, layered photo editing, score and piano roll |
| [AI base / Browser control](https://lazychun.github.io/fat-notes-home/en/docs/plugins) | Knowledge base, the retrieval node, and OCR; Playwright browser-automation nodes |

More plugins: [plugin index](https://lazychun.github.io/fat-notes-home/en/docs/plugins).

## Blocks at a glance

| Category | Examples |
| --- | --- |
| Documents | Text, Markdown, rich text, code (Monaco), Excel, Word, PPT, PDF |
| Charts | Line, pie, radar, heatmap, candlestick, tree, sankey, funnel, and more (ECharts) |
| Media | Image, video, audio, carousel, IFrame, QR code |
| Forms | Input, date, switch, select, slider, color, upload, transfer, cascader |
| Layout | Group, panel, tabs, split, main panel / sidebar / status bar / menu bar |
| Data | Data source, table, filter, time filter, spider, ETL DAG |
| Other | Terminal, topology, flowchart, swimlane, mind card, screen task, schedule, variable, modal |

Also included: global search (ripgrep), Chinese and English UI, in-app updates, and a custom frameless window. ffmpeg is downloaded on first use when a media node needs it.

Screenshots are from the demo workspace of the current build. The UI shifts slightly between versions. Full tour: [Feature overview](https://lazychun.github.io/fat-notes-home/en/docs/guides/features).

## Install

Get the current Windows installer from the [download page](https://lazychun.github.io/fat-notes-home/en/download). Requirements: Windows 10 or later, with the WebView2 runtime (already present on most Windows 10 / 11 systems). After install, pick a local folder as the workspace. Notes, attachments, and settings are written there.

The installer is published by an individual developer and is not yet signed with a commercial certificate. On first launch, Windows SmartScreen may say that it protected your PC. You can continue either way:

1. In the warning, choose **More info** → **Run anyway**
2. Or right-click the installer → **Properties** → check **Unblock** → **OK**, then run it

## Run from source

This is for changing FatNotes itself. If you only want to use the app, install the package and skip this setup.

- Windows 10+ (WebView2)
- Python **3.12.3** (do not use 3.13+; the `cgi` module was removed)
- Node.js ≥ 18

```bash
npm install
pip install -r requirements.txt
```

Two terminals:

```bash
# Terminal 1: frontend watch build, output in dist/static/web
npm run dev

# Terminal 2: start the desktop app in dev mode (PowerShell)
$env:PY_MODE='dev'; python src/main.py
```

In dev mode FastAPI reloads on change, webpack rebuilds incrementally, and Bottle (default `:8888`) serves the frontend. On CMD use `set PY_MODE=dev && python src/main.py`. If a port is taken, the app switches to a free one and writes the real backend port to `window.__FAT_SERVER_PORT__`.

Production package:

```bash
pack.bat
```

That builds the frontend, stamps the version, packs with PyInstaller, and runs Inno Setup 6 to produce `dist/FatNotes-Setup-<version>.exe`. The build machine needs [Inno Setup 6](https://jrsoftware.org/isdl.php).

### Architecture

```
┌─────────────────────────────────────────────┐
│              pywebview (WebView2)           │  desktop window
├─────────────────────────────────────────────┤
│  React 18 + antd 6 + Redux Toolkit          │  UI (Bottle, default :8888)
│  pluginSdk: Module Federation at runtime    │
├─────────────────────────────────────────────┤
│  FastAPI (default :8022) + 40+ services     │  backend
│  engine/BlockFlowEngine                     │  flow execution
├─────────────────────────────────────────────┤
│  extensions/                                 │  runtime plugins
│  ├── bespokePlugins/{local,remote}/<id>/    │
│  └── collections/ · queries/                │
└─────────────────────────────────────────────┘
```

| Layer | Stack |
| --- | --- |
| Shell | pywebview 6 (WebView2), Win32 API |
| Backend | Python 3.12, FastAPI, Uvicorn, Bottle, SQLite |
| Frontend | React 18, Redux Toolkit, react-intl, antd 6 |
| Editors | Monaco, Slate, Univer |
| Charts & canvas | ECharts 6, AntV X6, GridStack |
| Plugins | @module-federation/runtime |
| Packaging | Webpack 5, PyInstaller, Inno Setup |

### Layout

```
fat-notes/
├── src/
│   ├── main.py            # entry: window + FastAPI + Bottle
│   ├── engine/            # BlockFlowEngine
│   ├── services/          # backend services
│   └── frontend/          # React: blocks, plugin SDK, i18n
├── extensions/            # runtime plugins and queries
├── installer/             # Inno Setup script
├── docs/images/readme/    # screenshots used by this README
├── FatNotes.spec
└── pack.bat
```

### Write a plugin

```bash
npx fat-notes-extension-cli create my-plugin
```

A plugin receives `FatNotesPluginSDK` from `activate(sdk)` and can register block types, flow nodes, and UI contributions. `fn-ext pack` produces a zip you install under Extensions → Advanced plugins. See the [plugin development docs](https://lazychun.github.io/fat-notes-home/en/docs/plugin-dev).

## License

[AGPLv3](./LICENSE) © lazychun
