/*
 * @Author: lazychun
 * @Date: 2026-09-14 11:05:48
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 22:40:00
 */

// 基础组件类型
export enum BlockType {
  // 文本
  text = "text",
  table = "table",
  // 图片
  pic = "pic",
  // Markdown
  markdown = "markdown",
  // 评分
  rate = "rate",
  // 分组
  group = "group",
  // IFrame
  iframe = "iframe",
  // Excel
  excel = "excel",
  // Word
  word = "word",
  // PPT
  ppt = "ppt",
  // PDF
  pdf = "pdf",
  // 二维码
  qrcode = "qrcode",
  // 通用过滤器
  filter = "filter",
  // 时间过滤器
  timeFilter = "timeFilter",
  add = "add",
  // 拓扑
  topo = "topo",
  // 块面板
  blockPanel = "blockPanel",
  mainPanel = "mainPanel",
  secondaryPanel = "secondaryPanel",
  primarySidebar = "primarySidebar",
  statusBar = "statusBar",
  menuBar = "menuBar",
  // 功能面板
  functionPanel = "functionPanel",
  // 功能渲染卡片
  functionRender = "functionRender",
  // 弹框
  modal = "modal",
  // 抽屉
  drawer = "drawer",
  // 全局提示
  message = "message",
  // 通知提醒
  notification = "notification",
  // 页签
  tabs = "tabs",
  // 场景
  scene = "scene",
  // 分割面板
  splitter = "splitter",
  // 按钮
  button = "button",
  // 富文本
  rickText = "richText",
  // 终端
  terminal = "terminal",
  // 树组件
  treeSelect = "treeSelect",
  // 代码
  code = "code",
  // 走马灯
  carousel = "carousel",
  // 热力图
  heat = "heat",
  // 雷达图
  radar = "radar",
  // 折线图
  line = "line",
  // 饼图
  pie = "pie",
  // k线图
  candlestick = "candlestick",
  // 树图
  tree = "tree",
  // 矩形树图
  treemap = "treemap",
  // 桑基图
  sankey = "sankey",
  // 漏斗图
  funnel = "funnel",
  // 象形柱图
  pictorialBar = "pictorialBar",
  // 主题河流图
  themeRiver = "themeRiver",
  // 数据源
  dbSource = "dbSource",
  // 日历
  calendar = "calendar",
  // 动作
  action = "action",
  // 事件
  event = "event",
  // 搜索匹配 与上方搜索按钮配置匹配
  searchMatch = "searchMatch",
  // 时钟任务
  clock = "clock",
  // 校验组件
  validate = "validate",
  // 日志
  log = "log",
  // 变量
  variable = "variable",
  // 输入
  in = "in",
  // 输出
  out = "out",
  // 音频播放器
  audio = "audio",
  // 视频播放器
  video = "video",
  // 数据加工
  etlDag = "etlDag",
  // 泳道图
  swimlane = "swimlane",
  // 流程图
  stencil = "stencil",
  // 告警卡片
  alert = "alert",
  // 表单
  form = "form",
  // 输入框
  input = "input",
  // 日期选择器
  datePicker = "datePicker",
  // 开关
  switch = "switch",
  // 单选
  radio = "radio",
  // 多选
  checkbox = "checkbox",
  // 下拉框
  select = "select",
  // 多选下拉框
  mulitSelect = "mulitSelect",
  // 滑动条
  slider = "slider",
  // 颜色选择器
  colorPicker = "colorPicker",
  // 颜色
  color = "color",
  // 上传
  upload = "upload",
  // 穿梭框
  transfer = "transfer",
  // 自动完成
  autoComplete = "autoComplete",
  // 级联选择
  cascader = "cascader",
  // 数据获取
  spider = "spider",
  // 任务相关卡片
  // 屏幕操作
  screenTask = "screenTask",
  // 思维卡片
  think = "think",
}

interface BlockSize {
  w: number;
  h: number;
  minW: number;
  minH: number;
  maxW?: number;
  maxH?: number;
}

// 组件默认大小
export const DEFAULT_BLOCK_SIZE: { [key: string]: BlockSize } = {
  [BlockType.heat]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.radar]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.line]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.pie]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.candlestick]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.table]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.text]: {
    w: 4,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.pic]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.video]: {
    w: 12,
    h: 32,
    minW: 4,
    minH: 8,
  },
  [BlockType.markdown]: {
    w: 12,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.rickText]: {
    w: 12,
    h: 32,
    minW: 1,
    minH: 2,
  },

  [BlockType.rate]: {
    w: 8,
    h: 2,
    minW: 1,
    minH: 2,
  },
  [BlockType.iframe]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.excel]: {
    w: 12,
    h: 32,
    minW: 4,
    minH: 4,
  },
  [BlockType.word]: {
    w: 12,
    h: 32,
    minW: 4,
    minH: 4,
  },
  [BlockType.ppt]: {
    w: 12,
    h: 32,
    minW: 4,
    minH: 4,
  },
  [BlockType.pdf]: {
    w: 12,
    h: 32,
    minW: 4,
    minH: 4,
  },
  [BlockType.qrcode]: {
    w: 8,
    h: 32,
    minW: 1,
    minH: 2,
  },
  [BlockType.filter]: {
    w: 24,
    h: 8,
    minW: 8,
    minH: 6,
    maxH: 16,
  },
  [BlockType.timeFilter]: {
    w: 8,
    h: 6,
    minW: 6,
    minH: 6,
    maxH: 6,
  },
  [BlockType.variable]: {
    w: 12,
    h: 6,
    minW: 6,
    minH: 6,
    maxH: 8,
  },
  [BlockType.add]: {
    w: 6,
    h: 16,
    minW: 6,
    minH: 26,
  },
  [BlockType.topo]: {
    w: 8,
    h: 32,
    minW: 8,
    minH: 32,
  },

  [BlockType.blockPanel]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.mainPanel]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.secondaryPanel]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.primarySidebar]: {
    w: 6,
    h: 64,
    minW: 6,
    maxW: 8,
    minH: 2,
  },
  [BlockType.statusBar]: {
    w: 24,
    h: 4,
    minW: 24,
    maxW: 24,
    minH: 4,
    maxH: 4,
  },
  [BlockType.menuBar]: {
    w: 24,
    h: 20,
    minW: 8,
    minH: 4,
  },
  [BlockType.functionPanel]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.code]: {
    w: 16,
    h: 48,
    minW: 8,
    minH: 16,
  },
  [BlockType.terminal]: {
    w: 16,
    h: 48,
    minW: 8,
    minH: 16,
  },
  [BlockType.functionRender]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.modal]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.drawer]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.message]: {
    w: 24,
    h: 16,
    minW: 8,
    minH: 2,
  },
  [BlockType.notification]: {
    w: 24,
    h: 20,
    minW: 8,
    minH: 2,
  },
  [BlockType.form]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.tabs]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.scene]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.splitter]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 2,
  },
  [BlockType.carousel]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 8,
  },
  [BlockType.dbSource]: {
    w: 8,
    h: 64,
    minW: 1,
    minH: 2,
  },
  [BlockType.spider]: {
    w: 16,
    h: 64,
    minW: 1,
    minH: 2,
  },
  [BlockType.etlDag]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 4,
  },
  [BlockType.screenTask]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 4,
  },
  [BlockType.think]: {
    w: 24,
    h: 64,
    minW: 8,
    minH: 4,
  },
  [BlockType.input]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.button]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.datePicker]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.switch]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.radio]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.checkbox]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.select]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.mulitSelect]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.cascader]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.autoComplete]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.slider]: {
    w: 8,
    h: 8,
    minW: 4,
    minH: 2,
  },
  [BlockType.colorPicker]: {
    w: 8,
    h: 8,
    minW: 1,
    minH: 2,
  },
  [BlockType.clock]: {
    w: 8,
    h: 48,
    minW: 6,
    minH: 16,
  },
  [BlockType.group]: {
    w: 24,
    h: 64,
    minW: 24,
    maxW: 24,
    minH: 6,
  },
};
