/*
 * @Author: lazychun
 * @Date: 2026-09-14 11:05:35
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 23:46:15
 */
enum IconType {
  // 关闭图标
  CLOSE = "chromeClose",
  // 删除图标
  TRASH = "trash",
  // 窗口最大化
  WIN_MAX = "chromeMaximize",
  // 窗口最小化
  WIN_MIN = "chromeMinimize",
  // 窗口还原
  WIN_RESTORE = "chromeRestore",
  // 账号信息
  ACCOUNT = "account",
  // 设置
  SETTINGS_GEAR = "settingsGear",
  //
  GEAR = "gear",
  // 文件
  FILES = "files",
  FILE_MEDIA = "fileMedia",
  AUDIO = "audio",
  FOLDER_OPEN = "folderOpen",
  // 搜索
  SEARCH = "search",
  // LOGO
  LOGO = "logo",
  // 布局
  LAYOUT = "layout",
  LAYOUT_MENU_BAR = "layoutMenuBar",
  LAYOUT_PANEL = "layoutPanel",
  LAYOUT_PANEL_OFF = "layoutPanelOff",
  LAYOUT_SIDEBAR_LEFT = "layoutSidebarLeft",
  LAYOUT_SIDEBAR_LEFT_OFF = "layoutSidebarLeftOff",
  LAYOUT_SIDEBAR_RIGHT = "layoutSidebarRight",
  LAYOUT_SIDEBAR_RIGHT_OFF = "layoutSidebarRightOff",
  // 事件连线
  EVENT_LINK_LINES = "eventLinkLines",
  EVENT_LINK_LINES_OFF = "eventLinkLinesOff",
  // 预览模式（实心眼为预览，描边眼为正常）
  PREVIEW_MODE = "previewMode",
  PREVIEW_MODE_OFF = "previewModeOff",
  LAYOUT_PANEL_RIGHT = "layoutPanelRight",
  LAYOUT_PANEL_LEFT = "layoutPanelLeft",
  LAYOUT_PANEL_JUSTIFY = "layoutPanelJustify",
  LAYOUT_PANEL_CENTER = "layoutPanelCenter",
  LAYOUT_CENTERED = "layoutCentered",
  LAYOUT_ACTIVITY_BAR_RIGHT = "layoutActivityBarRight",
  LAYOUT_ACTIVITY_BAR_LEFT = "layoutActivityBarLeft",
  LAYOUT_STATUS_BAR = "layoutStatusbar",
  SCREEN_FULL = "screenFull",
  EYE = "eye",
  EYE_CLOSED = "eyeClosed",
  CHECK = "check",
  DISCARD = "discard",
  CHEVRON_RIGHT = "chevronRight",
  CHEVRON_DOWN = "chevronDown",
  NEW_FILE = "newFile",
  REFRESH = "refresh",
  ADD = "add",
  ELLIPSIS = "ellipsis",
  EDIT = "edit",
  ACTION = "activeBreakpoints",
  DIFF_ADD = "diffAdd",
  BELL = "bell",
  ARCHIVE = "archive",
  CODE = "code",
  BOOK = "book",
  ARROW_LEFT = "arrowLeft",
  RUN = "run",
  COLOR = "color",
  BOLD = "bold",
  ITALIC = "italic",
  DATABASE = "database",
  MY_SQL = "mysql",
  SQLITE = "sqlite",
  EXCEL = "excel",
  SCRIPT = "script",
  PYTHON = "python",
  SERVER_PROCESS = "serverProcess",
  SERVER = "server",
  // 系统变量标记：圆圈、叉和两侧弧线
  SYSTEM_MARK = "systemMark",
  MARIA_DB = "mariadb",
  POSTGRE_SQL = "postgresql",
  TIMESCALE_DB = "timescaledb",
  COPY = "copy",
  TREND_NORMAL = "trendNormal",
  TREND_AREA = "trendArea",
  TREND_BAR = "trendBar",
  TREND_DASH = "trendDash",
  TREND_DOT = "trendDot",
  THEME_CLASSIC = "themeClassic",
  THEME_COLD = "themeCold",
  THEME_HOT = "themeHot",
  LINE_CHAMFER = "lineChamfer",
  LINE_FILLET = "lineFillet",
  LINE_SQUARE = "lineSquare",
  ARROW_TO = "arrowTo",
  SYNC = "sync",
  S_CLOSE = "close",
  CIRCUIT_BOARD = "circuitBoard",
  CIRCLE_OUTLINE = "circleOutline",
  FILTER = "filter",
  TELESCOPE = "telescope",
  KEBAB_VERTICAL = "kebabVertical",
  TRIANGLE_RIGHT = "triangleRight",
  REMOVE = "remove",
  DATA_UNVERIFIED = "dataUnverified",
  WINDOW = "win",
  INFO = "info",
  CLEAR_ALL = "clearAll",
  COLLAPSE_ALL = "collapseAll",
  EXPAND_ALL = "expandAll",
  AI = "ai",
  AI2 = "ai2",
  EXTENSIONS = "extensions",
  TOOLS = "tools",
  TAG = "tag",
  REPLACE_ALL = "replaceAll",
  REPLACE = "replace",
  BLOCK_GROUP = "blockGroup",
  BLOCK_CANDLE = "blockCandle",
  BLOCK_LINE = "blockLine",
  BLOCK_PANEL = "blockPanel",
  BLOCK_EXCEL = "blockExcel",
  BLOCK_FILTER = "blockFilter",
  BLOCK_IFRAME = "blockIframe",
  BLOCK_IMAGE = "blockImage",
  BLOCK_VIDEO = "blockVideo",
  BLOCK_MARKDOWN = "blockMarkdown",
  BLOCK_PDF = "blockPdf",
  BLOCK_PIE = "blockPie",
  BLOCK_PPT = "ppt",
  BLOCK_RICH_TEXT = "blockRichtext",
  BLOCK_TABLE = "blockTable",
  BLOCK_TABS = "blockTabs",
  BLOCK_TEXT = "blockText",
  BLOCK_TIME_FILTER = "blockTimeFilter",
  BLOCK_WORD = "blockWord",
  BLOCK_RADAR = "blockRadar",
  BLOCK_HEAT = "blockHeat",
  BLOCK_SCENE = "blockScene",
  BLOCK_SPLITTER = "blockSplitter",
  BLOCK_CAROUSEL = "blockCarousel",
  BLOCK_THINK = "blockThink",
  BLOCK_FUNCTION_PANEL = "blockFunctionPanel",
  BLOCK_CODE = "blockCode",
  BLOCK_TERMINAL = "blockTerminal",
  BLOCK_DB_SOURCE = "blockDbSource",
  BLOCK_SPIDER = "blockSpider",
  BLOCK_ETL_DAG = "blockEtlDag",
  BLOCK_IN = "blockIn",
  BLOCK_OUT = "blockOut",
  BLOCK_VARIABLE = "blockVariable",
  BLOCK_FORM = "blockForm",
  BLOCK_INPUT = "blockInput",
  BLOCK_BUTTON = "blockButton",
  BLOCK_DATE_PICKER = "blockDatePicker",
  BLOCK_SWITCH = "blockSwitch",
  BLOCK_RADIO = "blockRadio",
  BLOCK_CHECKBOX = "blockCheckbox",
  BLOCK_SLIDER = "blockSlider",
  BLOCK_SELECT = "blockSelect",
  BLOCK_MULIT_SELECT = "blockMulitSelect",
  BLOCK_AUTO_COMPLETE = "blockAutoComplete",
  BLOCK_CASCADER = "blockCascader",
  BLOCK_RATE = "blockRate",
  BLOCK_COLOR_PICKER = "blockColorPicker",
  BLOCK_MODAL = "blockModal",
  BLOCK_DRAWER = "blockDrawer",
  BLOCK_MESSAGE = "blockMessage",
  BLOCK_NOTIFICATION = "blockNotification",
  BLOCK_QRCODE = "blockQrcode",
  BLOCK_CLOCK = "blockClock",
  BLOCK_SCREEN_TASK = "blockScreenTask",
  BLOCK_VSCODE_MAIN_PANEL = "vscodeMainPanel",
  BLOCK_VSCODE_SECONDARY_PANEL = "vscodeSecondaryPanel",
  BLOCK_VSCODE_SIDEBAR = "vscodeSidebar",
  BLOCK_VSCODE_STATUS_BAR = "vscodeStatusBar",
  BLOCK_VSCODE_MENU_BAR = "vscodeMenuBar",
  LIST_UNORDERED = "listUnordered",
  LIST_FILTER = "listFilter",
  RUN_ALL = "runAll",
  STOP = "debugStop",
  PLAY_CIRCLE = "playCircle",
  // 点击点
  RECORD = "record",
  // 预览
  PREVIEW = "preview",
  // 通过/检查
  PASS = "pass",
  // 移动
  MOVE = "move",
  // 拖拽把手
  GRIPPER = "gripper",
  // 列表选择
  LIST_SELECTION = "listSelection",
  // 上下箭头/滚动
  ARROW_BOTH = "arrowBoth",
  // 分支
  GIT_MERGE = "gitMerge",
  // 禁止/终止
  CIRCLE_SLASH = "circleSlash",
  // 地球/网络
  GLOBE = "globe",
  // 浏览器
  BROWSER = "browser",
  // 重启/刷新
  RESTART = "debugRestart",
  // JSON
  JSON = "json",
  // 导出
  EXPORT = "export",
  // 键盘按键
  RECORD_KEYS = "recordKeys",
  // 相机/截图
  DEVICE_CAMERA = "deviceCamera",
  // 摄像机/视频
  DEVICE_CAMERA_VIDEO = "deviceCameraVideo",
  // 火箭/启动
  ROCKET = "rocket",
  // 电脑/虚拟机
  VM = "vm",
  // 脉搏/性能
  PULSE = "pulse",
  // 终端
  TERMINAL = "terminal",
  // 喇叭/语音播报
  MEGAPHONE = "megaphone",
  // 声音/语音识别
  UNMUTE = "unmute",
  // 机器人
  HUBOT = "hubot",
  // 知识库
  LIBRARY = "library",
  // 问题
  QUESTION = "question",
  // 保存
  SAVE = "save",
  // 历史
  HISTORY = "history",
  // 剪切板
  CLIPPY = "clippy",
  // 邮件
  MAIL = "mail",
  // 已读邮件
  MAIL_READ = "mailRead",
  // 油漆桶
  PAINTCAN = "paintcan",
  // 注释
  COMMENT = "comment",
  // 变量符号
  SYMBOL_VARIABLE = "symbolVariable",
  // 字符串符号
  SYMBOL_STRING = "symbolString",
  // 运算符符号
  SYMBOL_OPERATOR = "symbolOperator",
  // 输出面板/日志
  OUTPUT = "output",
  // 输入
  SIGN_IN = "signIn",
  // 输出
  SIGN_OUT = "signOut",
  // 时钟/等待
  WATCH = "watch",
  // 上传
  CLOUD_UPLOAD = "cloudUpload",
  // 下载
  DESKTOP_DOWNLOAD = "desktopDownload",
  // ETL工作流
  FLOW_ETL = "flowEtl",
  // 屏幕工作流
  FLOW_SCREEN = "flowScreen",
  // 思维工作流
  FLOW_THINK = "flowThink",
  // 富文本
  FLOW_RICH_TEXT = "flowRichText",
  // 大屏预览
  BIG_SCREEN = "bigScreen",
  // 大屏轮播
  BIG_SCREEN_CAROUSEL = "bigScreenCarousel",
}

export default IconType;
